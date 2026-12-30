# Chặng 2: khung ba chế độ và tiên phủ sau Hero (30/12/2026)

- Build, `eslint .`, `check:rules`, i18n, `check-modes`, `check-stores`, `check-story`: đạt.
- JS ban đầu tăng 2,8 kB gzip (152,63 lên 155,43). Code chế độ 10,2 kB gzip, chỉ tải khi chọn.
- `ux` trên bản dựng kiểu production so với commit 400b6fa, 8 chương, 1000×640, giảm chuyển động: bố cục và chữ không đổi, nút chọn không hiện. Còn khác vị trí sao, vì sao rải ngẫu nhiên và thứ tự gọi số ngẫu nhiên thay đổi. Sau khi lọc các chấm sao, khác trung bình 0,01 đến 0,12 trên 255. Chưa so từng khung khi đang chuyển động.
- Trình duyệt: phím mũi tên, bấm liên tục (giữ lựa chọn cuối), đổi từ Menu, nhớ lựa chọn, mở thẳng `?mode=video#work`, Back, tải code lỗi (ở lại chế độ cũ, có thông báo), không có WebGL (hiện ảnh tĩnh).
- Bề ngang 320, 768, 1024, 1920 không tràn.
- Chưa làm: đo FPS trên card đồ hoạ thật và điện thoại thật, Lighthouse.

## Chân long thời gian thực

- Mô hình xuất từ cảnh Blender vòng 13, dựng ở tư thế duỗi thẳng rồi uốn theo đường bay trong shader. Cả bộ gồm thân, vảy, bờm, 1.648 dải lửa và cá koi nặng 588 kB, chỉ tải khi tiên phủ đã hiện.
- `node tools/check-dragon.mjs`: cá và rồng không nhảy vị trí, luôn có hình tiếp nối, mô hình mở được.
- Xem khung hình tại các mốc 3 đến 19 giây: hoá rồng, quay nhìn người xem, tan thành sáng, về làm cá.
- Rồng không xuất hiện khi giảm chuyển động, đứng yên khi bấm Dừng chuyển động, không bay lên trong chương Works.
- Không có rồng thì không tốn lượt vẽ nào thêm.
- Chưa đo: FPS trên card đồ hoạ thật khi rồng đang bay, điện thoại thật.
