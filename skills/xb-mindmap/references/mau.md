# Tổ chức nhánh trong XB Mindmap

Đặt tên chương ở gốc. Dùng đề mục làm nhánh chính. Mỗi nhánh nên trả lời được một câu hỏi ôn tập. Độ sâu phụ thuộc vào số lớp ý trong bài.

## Khi nào gộp và khi nào tách

| Nội dung nguồn | Cách trình bày |
|---|---|
| Danh sách thuộc tính ngắn cùng trả lời một câu hỏi | Gộp thành các dòng trong một ô. Giữ nguyên tên và thứ tự từng thuộc tính. |
| Các khái niệm dễ nhầm | Tách thành các nhánh ngang cấp. Dùng cùng thứ tự tiêu chí khi đối chiếu. |
| Định nghĩa đi kèm ví dụ | Giữ định nghĩa trên cây. Đặt ví dụ dưới khái niệm tương ứng và ghi trang nguồn. |
| Trình tự có điều kiện | Nối các bước theo đúng thứ tự. Đặt mỗi điều kiện ở bước mà nó chi phối. |
| Công thức có nhiều biến | Giữ nguyên biểu thức trong một ô. Đặt ý nghĩa biến, đơn vị và phạm vi áp dụng ở các nút con. |
| Bảng hoặc sơ đồ nhiều quan hệ | Giữ hình gốc nếu đọc được. Ghi kết luận chính thành chữ và giải thích cách đọc trong bình luận. |

## Ví dụ

Trong một bài thống kê, đặt trung bình cộng và trung vị ngang cấp. Dưới trung vị, tách cách xử lý số quan sát lẻ và chẵn. Nếu bài cho một bộ số liệu để luyện tập, giữ bộ số liệu cạnh câu hỏi và chỉ đưa lời giải khi được yêu cầu.

## Ví dụ với biểu đồ

Trong bài kế toán quản trị, đặt từng cách phân loại chi phí dưới một đề mục riêng. Dưới biến phí, đặt nhận xét về quan hệ giữa sản lượng và tổng biến phí thành một ý, rồi đặt biểu đồ nguồn cạnh ý đó. Nếu có tệp PNG trích từ tài liệu, dàn ý có thể dùng cấu trúc sau.

```text
# Ứng xử của chi phí
  - Phân loại theo mức độ hoạt động
  ! tree
    - Biến phí
      - Tổng biến phí thay đổi theo sản lượng
      - Biểu đồ tổng biến phí
      ! example
      @ bien-phi.png
```

Khi đọc nhánh, kiểm tra biểu đồ nằm dưới phần Hình ảnh với tên ô nguồn là Biến phí. Khi tài liệu có nhiều cách phân loại, hãy tách từng tiêu chí và kiểm tra đủ các thành viên của mỗi nhóm.

## Kiểm tra trước khi gửi

Đọc từ gốc đến một nút sâu nhất để kiểm tra quan hệ giữa các ý. Đối chiếu từng nhóm với đề mục gốc, kể cả ví dụ, điều kiện, ngoại lệ và phần cuối bài. Đảm bảo có thể phân biệt các nhánh bằng nhãn khi chuyển giữa giao diện sáng và tối.
