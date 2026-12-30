# Video Editor, chặng 2: khung ba chế độ và rồng thời gian thực

**Goal:** đổi được giữa AI Product Designer và Video Editor ngay tại Hero, rồi cuộn qua hố đen vào tiên phủ có chân long bay thật.

**Spec:** `../specs/2026-12-30-video-editor-tien-phu-design.md`, tasks 6.2 đến 6.6 và 6.11 của `docs/ke-hoach-multi-mode-2026-12.md`.

## Quyết định

- `ux` là mặc định và không ghi `?mode` lên địa chỉ. Bản chính thức chỉ có `ux`, nên nút chọn chế độ không hiện.
- Chỉ role và lời giới thiệu ở Hero đổi. Tên, PORTFOLIO, 2026 và hố đen giữ nguyên.
- Tiên phủ có canvas riêng nằm trên thiên hà, khác với spec ("không tạo canvas thứ hai"). Lý do: cảnh thiên hà có chuỗi hậu kỳ riêng, tách ra thì chế độ `ux` không phải sửa. Khi tiên phủ che kín, thiên hà ngừng vẽ, nên mỗi lúc chỉ một cảnh chạy.
- Không làm preset hố đen (6.4) vì Hero giữ nguyên.
- Lịch sử trình duyệt: địa chỉ là nguồn đúng. Bấm Back về một mục không có `?mode` thì về `ux`.

## Việc

1. `tools/check-modes.mjs` trước, rồi `src/lib/modeUrl.js`, `src/data/modes.js`, `src/stores/useModeStore.js`, nối `useRouteStore`.
2. `src/components/ui/ModeSwitcher.jsx`, `src/hooks/useModeTransition.js`, `src/styles/mode.css`, nối Hero và Menu.
3. `src/modes/video/`: `VideoChapters.jsx` (nội dung), `VideoWorld.jsx` (canvas, đường camera, mặt nạ theo miệng hố đen).
4. `ux` không đổi: so ảnh trước và sau ở Hero và các chương.
5. Rồng: xuất lưới gọn từ Blender, uốn thân theo đường bay trong shader, lửa bờm bằng dải WebGL, vòng cá và rồng.

## Review Focus

- `?mode=video` trên bản chính thức phải về `ux`.
- Tải code chế độ lỗi: ở lại chế độ cũ, có thông báo.
- Bấm đổi liên tục: kết thúc ở lựa chọn cuối.
- Cuộn khi đang chuyển: chữ về đúng chỗ ngay.
- Mở thẳng `/?mode=video#work`: tới đúng chương.
