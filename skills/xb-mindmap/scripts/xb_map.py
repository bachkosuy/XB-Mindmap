"""Build an XB study map from a UTF-8 outline. Only --publish submits to the local app."""
import argparse, base64, json, os, re, subprocess, time, uuid
from pathlib import Path

HOME = Path(os.environ.get("XB_MINDMAP_HOME") or Path.home() / "XB-Mindmap").expanduser().resolve()
import unicodedata
from collections import Counter

# Patterns describe the meaning of an item. The local app chooses theme-specific fills.
PATTERNS={
    "steps":   ("paper","elbow"),
    "compare": ("paper","smooth"),
    "tree":    ("soft","elbow"),
    "formula": ("soft","line"),
    "check":   ("bare","smooth"),
    "example": ("paper","line"),
    "concept": ("soft","smooth"),
}

def plain(text):
    t=unicodedata.normalize('NFD',text.casefold().replace("đ","d"))
    return "".join(c for c in t if not unicodedata.combining(c))

def infer(n):
    title=plain(n["text"].splitlines()[0])
    kids=n["kids"]
    if re.search(r"(?<![<>!=])=(?!=)",title) and not n.get("figure"):
        return "formula"
    if kids:
        if re.search(r"\b(quy trinh|trinh tu|tien trinh|cac buoc|chu trinh|process|stages|workflow)\b",title) or (len(kids)>1 and all(re.match(r"(buoc|step)\s*\d+",plain(k["text"])) for k in kids)):
            return "steps"
        if re.search(r"\b(so sanh|phan biet|doi chieu|khac nhau|versus|vs|compare|comparison)\b",title):
            return "compare"
        if re.search(r"\b(kiem tra|luu y|rui ro|sai sot|dieu kien|han che|van de|checklist|risks)\b",title):
            return "check"
        if re.search(r"\b(phan loai|cac loai|cac cap|nhom|co cau|he thong|phan cap|types|hierarchy)\b",title):
            return "tree"
    if n.get("figure") or re.match(r"^(vi du|tinh huong|minh hoa|case study|example)\b",title):
        return "example"
    if len(kids)>=2 and all(k.get("figure") or any("figure" in j for j in k["kids"]) for k in kids):
        return "compare"
    if len(kids)>=4 and all(k["kids"] and not k.get("figure") for k in kids):
        return "tree"
    return None

def design(root,nodes):
    stats=Counter()
    def apply(n,depth,parent_style):
        role=n.pop("_pattern",None) or infer(n)
        if not role and (depth==0 or depth==1 and root["studyRole"]=="concept"):role="concept"
        current=parent_style
        if role:
            n["studyRole"]=role
            stats[role]+=1
            paint,wire=PATTERNS[role]
            current=dict(paint=paint,wire=wire)
            if depth and (current!=parent_style or depth==1):
                n["branchViz"]=current
        if depth:
            n["bold"]=depth==1 or bool(n["kids"]) or role=="formula" or ("figure" in n and len(n["text"])<55)
            n["size"]=18 if depth==1 or (role=="formula" and len(n["text"])<=40) else 16
        for child in n["kids"]:
            apply(child,depth+1,current)
    apply(root,0,None)
    branches=root["kids"]
    width=len(branches)
    role=root["studyRole"]
    if role=="steps" or width==1: flow="right"
    elif len(nodes)>=36 and width>=3: flow="groups"
    elif role in ("tree","compare") and width<=4 and len(nodes)<=10 and max(len(c["text"]) for c in branches)<60: flow="down"
    elif width<=3 and len(nodes)<16: flow="right"
    else: flow="balance"
    paint,wire=PATTERNS[role]
    root["viz"]=dict(flow=flow,paint=paint,wire=wire)
    print("Bố cục",flow,"·",", ".join(f"{k} {v}" for k,v in stats.items()))



LIMIT = 8*1024*1024

def phrase_text(raw, num, offset=0):
    """Strip inline glosses. WebView2 indexes strings in UTF-16 code units."""
    parts, phrases = [], []
    def append(s):
        nonlocal offset
        parts.append(s)
        offset += len(s.encode("utf-16-le")) // 2
    while "⟦" in raw or "⟧" in raw:
        prefix, _, tail = raw.partition("⟦")
        pair, close, raw = tail.partition("⟧")
        term, _, body = pair.partition("::")
        if ("⟧" in prefix or "⟦" in pair or not close or not term.strip()
                or term != term.strip() or not body.strip()):
            raise ValueError(f"Dòng {num}: cần ⟦keyword::nghĩa tiếng Việt⟧, không lồng ghi chú")
        append(prefix)
        start = offset
        append(term)
        phrases.append(dict(start=start, end=offset, body=body.strip()))
    return "".join(parts)+raw, phrases

def build(path, group):
    stack, nodes, root = [], [], None
    for num, raw in enumerate(path.read_text(encoding="utf-8-sig").splitlines(),1):
        if not raw.strip():
            continue
        def require(cond, msg):
            if not cond:
                raise ValueError(f"Dòng {num}: {msg}")
        require("\t" not in raw,"dùng hai dấu cách mỗi cấp")
        indent = len(raw)-len(raw.lstrip(" "))
        require(indent%2==0,"thụt dòng lẻ")
        d = indent//2
        op, _, text = raw.strip().partition(" ")
        text=text.strip()
        require(text and op in ("#","-","|",">","+","@","!"),"thiếu nhãn hoặc ký hiệu không hợp lệ")
        if op in ("|",">","+","@","!"):
            require(d < len(stack) and d==len(stack)-1,"đặt nội dung bổ sung ngay dưới nút, cùng mức thụt")
            n=stack[d]
            if op=="!":
                require(text in PATTERNS and "_pattern" not in n,"kiểu không hợp lệ hoặc khai báo lặp")
                n["_pattern"]=text
            elif op=="|":
                prefix=n["text"]+"\n• "
                line, marks=phrase_text(text,num,len(prefix.encode("utf-16-le"))//2)
                n["text"]=prefix+line
                if marks:n.setdefault("phrases",[]).extend(marks)
            elif op=="+":
                n.setdefault("comments", []).append(text)
            elif op==">":
                n["source"]=(n.get("source","")+"\n"+text).strip()
            else:
                require("figure" not in n and re.fullmatch(r"[\w.-]+\.png",text,re.I),"cần tên PNG nằm cạnh dàn ý")
                pic=(path.parent/text).resolve()
                require(pic.parent==path.parent.resolve() and pic.stat().st_size<1450000,"PNG phải ở cùng thư mục và nhỏ hơn 1,45 MB")
                buf=pic.read_bytes()
                require(buf.startswith(b"\x89PNG\r\n\x1a\n") and 0<int.from_bytes(buf[16:20],"big")<=5000 and 0<int.from_bytes(buf[20:24],"big")<=5000,"PNG không hợp lệ")
                n["figure"]="data:image/png;base64,"+base64.b64encode(buf).decode()
            continue
        require((op=="#" and root is None and d==0) or (op=="-" and root and 1<=d<=len(stack)), "một gốc # duy nhất, không nhảy cấp")
        require(d<=80 and len(nodes)<5000,"vượt giới hạn nhập XB")
        text,marks=phrase_text(text,num)
        n=dict(id=str(uuid.uuid4()),text=text,kids=[],study=True,fill=True,
               bold=d<3,size=21 if not d else 16)
        if marks:n["phrases"]=marks
        if d==1:
            n["side"]=-1 if len(root["kids"])%2==0 else 1
        if d:
            parent=stack[d-1]
            require(not any(x["text"]==text for x in parent["kids"]),"trùng nhánh cùng cấp")
            parent["kids"].append(n)
        else:
            root=n
        stack[d:]=[n]
        nodes.append(n)
    if not root or not root["kids"] or len(root["text"])>150 or not 0<len(group.strip())<=100:
        raise ValueError("Cần gốc ≤150 ký tự, ít nhất một nhánh và tên thư mục ≤100 ký tự")
    design(root,nodes)
    def weight(n):
        return max(1+len(n["text"])/40+(4 if "figure" in n else 0),sum(weight(c) for c in n["kids"]))
    totals=[0,0]
    for branch in root["kids"]:
        side=0 if totals[0]<=totals[1] else 1
        branch["side"]=1 if side==0 else -1
        totals[side]+=weight(branch)
    print(f'{len(nodes)} nút, {len(root["kids"])} nhánh chính, {sum("figure" in n for n in nodes)} hình, {sum(len(n.get("phrases", [])) for n in nodes)} ghi chú từ khóa, {sum(len(n.get("comments", [])) for n in nodes)} bình luận')
    return dict(title=root["text"],group=group.strip(),root=root)

def publish(home,body,token):
    exe=home/"XB Mindmap.exe"
    if not exe.exists() or "incoming:" not in (home/"ui/app.js").read_text(encoding="utf-8"):
        raise RuntimeError("Cần XB Mindmap có chức năng nhận sơ đồ từ skill.")
    inbox=home/"Data/Inbox"
    inbox.mkdir(parents=True,exist_ok=True)
    request=inbox/(token+".xbrequest")
    ok=inbox/(token+".ok")
    err=inbox/(token+".error")
    print("Mã chuyển:",token,flush=True)
    if err.exists():
        raise RuntimeError(err.read_text(encoding="utf-8"))
    if not ok.exists() and not request.exists():
        tmp=inbox/(token+".part")
        with tmp.open("xb") as f:
            f.write(body)
        tmp.rename(request)
    if not ok.exists():
        subprocess.Popen([str(exe)],cwd=home,stdin=subprocess.DEVNULL,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    for _ in range(160):
        if err.exists():
            raise RuntimeError(err.read_text(encoding="utf-8"))
        if ok.exists():
            data=json.loads((home/"Data/library.json").read_text(encoding="utf-8-sig"))
            target=next((m for m in data["maps"] if m.get("delivery")==token),None)
            if not target or target.get("trash") or target["title"]!=json.loads(body)["title"]:
                raise RuntimeError("Cần kiểm tra lại sơ đồ đã gửi. Không tự gửi lại.")
            group=next(g["title"] for g in data["groups"] if g["id"]==target["group"])
            print("Đã xác nhận trong XB Mindmap:",group,"/",target["title"],"|",target["id"])
            if request.exists():request.unlink()
            return
        time.sleep(.25)
    raise TimeoutError("Ứng dụng chưa xác nhận. Yêu cầu có thể còn chờ. Chạy lại với --token "+token+" và cùng tệp, không tạo mã mới.")

if __name__=="__main__":
    p=argparse.ArgumentParser()
    p.add_argument("outline",type=Path)
    p.add_argument("--group",default="Cá nhân")
    p.add_argument("--out",type=Path,required=True)
    p.add_argument("--publish",action="store_true")
    p.add_argument("--token",type=lambda x:uuid.UUID(x).hex)
    opt=p.parse_args()
    if opt.token:
        body=opt.out.read_bytes()
    else:
        data=build(opt.outline,opt.group)
        body=json.dumps(data,ensure_ascii=False).encode()
        if len(body)>LIMIT:raise ValueError("Quá 8 MiB. Giảm dung lượng hình hoặc tách theo chương.")
        opt.out.parent.mkdir(parents=True,exist_ok=True)
        with opt.out.open("xb") as f:f.write(body)
    if opt.publish:
        publish(HOME,body,opt.token or uuid.uuid4().hex)
