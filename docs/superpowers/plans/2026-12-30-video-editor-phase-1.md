# Video Editor, chặng 1: mẫu hình và bản thử tốc độ

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Có ảnh tĩnh chân long, cầu, hàng rào để Jue góp ý, và một trang thử chứng minh hố đen cùng mặt hồ phản chiếu chạy được trên web.

**Architecture:** Mẫu hình dựng bằng Blender (bpy) từ cảnh vòng 10, chỉ thay phần rồng, cầu, hàng rào. Trang thử là một trang Vite riêng, dùng nguyên shader hố đen của site để tính bản đồ tia một lần, rồi mỗi khung hình chỉ tô đĩa từ bản đồ đó.

**Tech Stack:** Blender 5 (bpy), three 0.186, @react-three/fiber 9, Vite 7, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-30-video-editor-tien-phu-design.md`

## Global Constraints

- Không sửa `src/3d/shaders/blackHole.js`, `BlackHole.jsx`, `CameraRig.jsx`, preloader, Hero.
- Trang thử không nằm trong bản build chính và không có link từ site.
- Chữ tối thiểu 14px, không em dash, không timecode, HUD hay lưới kỹ thuật.
- Cảnh web tối đa 350.000 đa giác (mức cao), 150.000 (mức vừa); dung lượng 8 MB và 3 MB.
- Nhánh `claude/project-thread-kenqak`, không merge khi Jue chưa duyệt.

## Review Focus

- Đổi kích thước cửa sổ hoặc xoay điện thoại: bản đồ tia phải tính lại, đĩa không méo.
- Mất ngữ cảnh WebGL: trang hiện nền tĩnh, không trắng màn hình.
- Thiết bị không ghi được texture float: lùi về half-float hoặc nền tĩnh.
- Tab ẩn rồi quay lại: thời gian đĩa không nhảy.
- `prefers-reduced-motion`: đĩa và mặt hồ đứng yên.

---

### Task 1: Chân long

**Files:** nguồn Blender ở `/mnt/project-files/art-direction/video-editor/vong-11-chan-long-cau-hang-rao/nguon/dragon.py`

- [ ] Đầu: trán rộng, gờ xích mộc, gờ mày che mắt, hàm vuông, răng nanh, sừng phân nhánh, bờm lửa trắng.
- [ ] Thân: vảy bạch kim, kẽ xám bạc, viền phát sáng, hàng vây lưng, vảy bụng lớn, chân có cơ, năm móng.
- [ ] Đuôi lửa thay vây cá, linh châu dưới cằm. Dài khoảng hai lần ngôi nhà.
- [ ] Kiểm: render cận đầu, nửa thân, toàn thân trong cảnh. Đếm đủ 5 móng, không có phần xuyên nhau rõ.

### Task 2: Cầu vòm trăng và hàng rào vân nguyệt

**Files:** cùng thư mục nguồn, `bridge.py`, `fence.py`

- [ ] `moonfence(points, h, panel=True)`: trụ ngọc, đầu trụ trăng khuyết ôm linh châu, thanh vịn cong, tấm mây rỗng. `panel=False` thay tấm bằng dải lụa sáng cho bờ gần ống kính.
- [ ] Cầu: vòm mảnh, hai đầu xoè vào bờ, gờ mây, linh ngọc ở đỉnh, lan can dùng `moonfence`.
- [ ] Quanh hồ: rào theo đường bờ, mở ở hai đầu cầu và cửa suối. Vườn: rào thấp, giữ cổng mái ngói.
- [ ] Kiểm: ở góc mặc định, cá và sen không bị che.

### Task 3: Ảnh cho Jue

- [ ] Render 1920px: góc mặc định, chân long trong cảnh, cận đầu rồng, cầu và hồ, vườn. Gửi vào thread.

### Task 4: Bản thử hố đen và mặt hồ

**Files:**
- Create: `tien-phu-lab.html`, `src/tien-phu-lab.jsx`
- Create: `src/3d/tienphu/rayMap.js`, `src/3d/tienphu/TienPhuSky.jsx`, `src/3d/tienphu/SpiritLake.jsx`
- Create: `src/3d/shaders/tienPhuSky.js`
- Test: `tools/check-tien-phu.mjs`

**Interfaces:**
- `createRayMap(gl, { width, height, observer, diskFrame, cameraMatrix, inverseProjection, steps }) -> { textures: Texture[], dispose() }`. Mỗi điểm lưu cho từng lần tia cắt đĩa: bán kính, góc, độ lệch màu; cộng cờ rơi vào hố.
- `TienPhuSky({ frozen, quality })` tô nền từ bản đồ tia. `SpiritLake({ sky, frozen })` lấy mẫu cùng texture để phản chiếu.

- [ ] Test trước: so khung hình tô từ bản đồ với khung hình của shader gốc cùng góc và cùng thời điểm; sai khác trung bình dưới 3/255.
- [ ] Viết bản đồ tia, nền, mặt hồ. Đo thời gian GPU của một khung so với shader gốc.
- [ ] Chạy lại phép so, build, lint, `check:rules`. Ghi `outputs/video-editor-phase-1/verification.md`.

## Các chặng sau, mỗi chặng một kế hoạch riêng

1. Hạ tầng ba chế độ và nút chuyển ở Hero (Task 6.2 đến 6.7, 6.11 trong plan tháng 12).
2. Cảnh tiên phủ đầy đủ trên web: nướng ánh sáng, tối ưu mô hình, cá, nước, chân long, đường camera.
3. Các chương, Thuỷ kính, bản điện thoại, giảm chuyển động.
4. Kiểm tra cuối và PR.
