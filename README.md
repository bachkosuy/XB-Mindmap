# XB Mindmap

Ứng dụng Windows x64 để tạo sơ đồ tư duy, vẽ đường nối, ghi chú theo cụm chữ và quản lý sơ đồ trong thư viện trên máy.

## Mở ứng dụng

1. Tải [XB-Mindmap-1.9.6-win-x64.zip](https://github.com/bachkosuy/XB-Mindmap/releases/download/v1.9.6/XB-Mindmap-1.9.6-win-x64.zip).
2. Giải nén vào thư mục có quyền ghi. Giữ nguyên thư mục `ui` và các tệp DLL bên cạnh tệp chạy.
3. Mở **XB Mindmap.exe**. Máy cần Microsoft Edge WebView2 Runtime và .NET Framework 4.x.

Nhấn **Tab** để thêm nhánh con, **Enter** để thêm nhánh cùng cấp và **F2** để sửa nội dung. Kéo chuột trái trên nền để chọn nhiều đối tượng. Dùng hai ngón trên bàn di chuột để di chuyển trong sơ đồ.

### Điểm mới từ bản 1.8 đến 1.9.6

- **Dán ảnh** — Sao chép ảnh hoặc chụp vùng màn hình bằng Windows + Shift + S. Đưa con trỏ lên một ô rồi nhấn Ctrl + V để gắn ảnh vào nhánh đó. Dán trên nền để đặt ảnh rời. Trong Đọc nhánh, ảnh nằm cuối bài và có nút định vị.
- **Định dạng từng cụm chữ** — Bôi chọn một phần nội dung để sửa hoặc dùng Ctrl + B, Ctrl + I và Ctrl + U. Kéo vùng chọn chạm vào đối tượng hoặc đường nối để chọn.
- **Dấu ngoặc** — Nối hai ý với phần chung ở cuối mục khi đọc. Chữ tự co theo khung lúc thu nhỏ ngoặc.

Xem [hướng dẫn sử dụng](Huong-dan.txt) để biết thêm về bình luận, ghi chú, phím tắt và xuất sơ đồ.

## Tạo sơ đồ bằng Codex

Skill [xb-mindmap](skills/xb-mindmap/SKILL.md) giúp Codex chuyển slide, chương sách hoặc ghi chú thành sơ đồ và gửi vào XB Mindmap trên máy. Skill giữ ngôn ngữ chính của tài liệu và hỗ trợ ghi chú nghĩa tiếng Việt trên từ khóa tiếng Anh.

1. Cài Python 3.9 trở lên. Trình chuyển đổi chỉ dùng thư viện chuẩn của Python.
2. Tải [XB-Mindmap-Skill.zip](https://github.com/bachkosuy/XB-Mindmap/releases/download/v1.9.6/XB-Mindmap-Skill.zip). Giải nén thư mục `xb-mindmap` vào `%USERPROFILE%\.codex\skills\`. Kiểm tra tệp `%USERPROFILE%\.codex\skills\xb-mindmap\SKILL.md`. Nếu đã có bản tùy chỉnh, hãy sao lưu trước khi thay thế.
3. Mặc định, skill tìm `XB Mindmap.exe` trong `%USERPROFILE%\XB-Mindmap`. Nếu cài ở nơi khác, mở PowerShell ngay tại thư mục chứa tệp EXE và chạy lệnh dưới đây.

```powershell
[Environment]::SetEnvironmentVariable('XB_MINDMAP_HOME', (Get-Location).Path, 'User')
```

4. Mở lại Codex, đính kèm tài liệu và nhập yêu cầu như sau.

> $xb-mindmap Tạo sơ đồ từ slide này, giữ ngôn ngữ gốc và mở trong XB Mindmap.

Khi chỉ cần tệp JSON, thêm yêu cầu “Chỉ xuất JSON”. Tùy chọn `--publish` của [trình chuyển đổi](skills/xb-mindmap/scripts/xb_map.py) gửi sơ đồ đến ứng dụng cục bộ, không tải lên GitHub.

## Thư viện và sao lưu

Ứng dụng tạo thư mục `Data` cạnh tệp chạy. Tệp `Data/library.json` giữ danh sách sơ đồ. Nội dung nằm trong `Data/Maps`, ảnh trong `Data/Figures`, tệp và video trong `Data/Attachments`. Đóng ứng dụng và sao lưu toàn bộ thư mục `Data` trước khi cập nhật hoặc chuyển máy. Để nâng cấp, giải nén gói mới vào thư mục ứng dụng cũ và giữ nguyên `Data`. Khi trở về phiên bản cũ, dùng bản sao lưu tương ứng. Bản tải về mở với thư viện mẫu. GitHub không đồng bộ thư viện cá nhân.

## Biên dịch và kiểm thử

Mã giao diện nằm trong `ui/`. Tệp `App.cs` chứa cửa sổ WinForms và phần giao tiếp với WebView2. Tệp `LibraryStore.cs` quản lý các tệp dữ liệu và ảnh. Kho đã có các DLL WebView2 SDK 1.0.4402.50 cho Windows x64.

Chạy trong PowerShell tại thư mục gốc của kho với trình biên dịch .NET Framework 4.x.

```powershell
.\build.ps1
Start-Process -FilePath '.\XB Mindmap.exe' -ArgumentList '--test' -Wait -WindowStyle Hidden
Get-Content -LiteralPath '.\TestData\result.txt' -Encoding UTF8
```

Chế độ kiểm thử dùng `TestData` riêng. Kết quả thành công bắt đầu bằng `PASS`.

## Thành phần bên thứ ba

Các tệp giấy phép đi kèm gồm [WebView2](WebView2-LICENSE.txt) và [thông báo liên quan](WebView2-NOTICE.txt), [D3 Hierarchy](d3-hierarchy-LICENSE.txt), [Lucide](lucide-LICENSE.txt), [perfect-freehand](perfect-freehand-LICENSE.txt) và [xyflow](xyflow-LICENSE.txt).
