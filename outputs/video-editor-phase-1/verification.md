# Video Editor, chặng 1: mẫu hình và bản thử web (30/12/2026)

## Mẫu hình
Ảnh và mã nguồn Blender: thư mục dự án `art-direction/video-editor/vong-11-chan-long-cau-hang-rao/`. Chờ Jue góp ý.

## Bản thử web
`tien-phu-lab.html` (không nằm trong bản build production).

| Kiểm tra | Kết quả |
| --- | --- |
| `node tools/check-tien-phu.mjs`: hố đen tô từ bản đồ tia so với shader gốc | sai khác trung bình 0,03/255 (ngưỡng 3) |
| Thời gian vẽ 8 khung nền 1280×720, máy cloud giả lập GPU bằng CPU | shader gốc 5,04 s, bản đồ tia 1,17 s, nhanh hơn khoảng 4,3 lần |
| `BLACK_HOLE_FRAG` sau khi tách đoạn dùng chung | giống từng ký tự với bản trước |
| `npm run build`, `npx eslint .`, `check:rules`, i18n, `check-story` | đạt |
| Trình duyệt 390×664 và 1440×900, giảm chuyển động | hiển thị đúng, không tràn ngang, không lỗi console |

## Chưa đo
FPS trên GPU thật: máy cloud không có GPU. Trang có số khung hình ở góc để đọc trên máy của Jue.

## Giới hạn của bản thử
Căn nhà, cây và cá còn là ảnh tĩnh. Chỉ hố đen, đĩa sáng và mặt nước chạy thời gian thực.

## Đo trên máy thật (30/12/2026)

Jue mở bản chạy thử trên máy tính của mình và đọc được 55 đến 60 khung hình mỗi giây. Chưa đo trên điện thoại thật.
