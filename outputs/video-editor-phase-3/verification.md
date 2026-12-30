# Chặng 3: tiên phủ 3D thật, camera đi trong cảnh (30/12/2026)

- Cảnh xuất từ Blender vòng 13: bỏ mặt không góc máy nào thấy, giảm lưới, nướng ánh sáng Cycles vào màu từng đỉnh. 387.000 đa giác, 3,9 MB, tải khi chọn chế độ.
- `node tools/check-estate.mjs`: camera không nhảy, không chạm đất, bầu trời luôn phủ kín cửa sổ ở 4 cỡ màn hình; cảnh trong giới hạn dung lượng và đa giác.
- `check-dragon`, `eslint`, `check:rules`, i18n, build: đạt. JS ban đầu không đổi (155,43 kB gzip), code chế độ 30,8 kB gzip.
- So bằng mắt với khung đã duyệt ở góc mặc định: bố cục, nhà, cầu, hồ, vườn, thác khớp. Khác: cỏ rõ từng lá hơn, cá bơi thật nên vị trí khác.
- Cá koi bơi dưới mặt nước, nhìn xuyên qua nước; đã sửa lỗi đuôi trông như rời thân.
- Trang thật: xem các chương About, Education, Works, Skills, Contact ở 960x540, Skills ở 1024x1100, Education ở 390x844 (điện thoại, ảnh tĩnh).
- Giảm chuyển động: hai ảnh cách nhau 4 giây giống hệt nhau. Không tải được cảnh: quay về ảnh tĩnh, nội dung đủ.
- Đổi chế độ qua lại 3 lần: số bộ đệm đồ hoạ trở về như cũ. Mỗi lần còn đếm thêm 4 texture và 3 chương trình khi canvas bị huỷ, chưa xác nhận trình duyệt đã thu hồi.
- Chưa đo: FPS trên card đồ hoạ thật, điện thoại thật, Lighthouse.
