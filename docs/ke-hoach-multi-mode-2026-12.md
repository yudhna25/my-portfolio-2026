# Kế hoạch: một vũ trụ, ba chế độ (Phase 6)

> **Cho agent triển khai:** dùng `superpowers:executing-plans`, làm lần lượt từng task, đánh dấu ô `- [ ]`.

**Mục tiêu:** cùng một trang, cùng một hố đen, người xem đổi được giữa AI Product Designer (`ux`), Video Editor (`video`) và 3D Artist (`3d`) ngay tại Hero; thêm chương Achievements & Certifications.

**Kiến trúc:** một store giữ mode, một file cấu hình cho mỗi mode, một bộ token CSS theo `data-mode` và một "look preset" điều khiển uniform của hố đen. Mode `ux` là bản gốc và luôn cho kết quả giống hiện tại. Nội dung riêng của `video` và `3d` chỉ tải khi được chọn.

**Nguồn yêu cầu:** brief của Jue ngày 24/12/2026. **Trạng thái: chờ Jue duyệt, chưa sửa code ứng dụng.**

---

## 1. Việc Jue cần chốt

Trả lời "duyệt" là mình làm theo cột **Đề xuất**.

| # | Brief viết | Trên `main` hiện tại | Đề xuất |
|:--|:--|:--|:--|
| Q1 | Kiểm ở Dark/Light toggle sẵn có | Site cố định nền tối từ 07/10; không còn nút đổi, không còn token sáng | **Giữ tối cho cả 3 mode.** Làm Light nghĩa là vẽ lại toàn bộ cảnh 3D cho nền sáng, nên tách thành việc riêng |
| Q2 | Dữ liệu ban đầu: Top 100 MoMo, Đồ án xuất sắc Arena, IELTS 7.0 | Site còn có TOKEN LEADER (Designathon 2026) và chứng chỉ dựng phim Green Academy; Arena đang ghi "Loại Xuất sắc kỳ 2" | **Thêm TOKEN LEADER và Green Academy.** Cần Jue xác nhận "Đồ án xuất sắc" là giải riêng hay chính là "Xuất sắc kỳ 2" |
| Q3 | Tên chương gợi ý "Hall of Stars" / "Đài Thiên Văn" | Nhãn chương nhỏ luôn giữ tiếng Anh, tiêu đề lớn dịch theo ngôn ngữ | Nhãn **Hall of Stars**; tiêu đề Vi **Đài Thiên Văn**, En **The Observatory** |
| Q4 | (không nhắc) | PR #16 (hút chữ Hero thật vào hố đen) còn mở từ 31/10, sửa đúng `PortalHeading`, `About`, `PortalBridge` | **Jue xem và quyết PR #16 trước Task 6.5.** Nếu chưa, mình làm trên `main` và PR #16 sẽ phải gỡ xung đột sau |
| Q5 | Mode `video`/`3d` dùng nội dung "PLACEHOLDER" | Production là trang đang chạy thật | **Ẩn 2 mode này trên production** đến khi có nội dung thật; bản preview Vercel luôn thấy đủ. Khi chỉ còn `ux`, Switcher cũng ẩn |

Các điểm lệch khác mình tự xử lý, không cần Jue trả lời:

- **Mode `ux` không còn là mono thuần.** Jue đã duyệt điểm nhấn hổ phách và đĩa bồi tụ vàng cam. "Giữ nguyên 100%" được hiểu là giữ đúng bản đang chạy trên `main`.
- **Works của `ux`** giữ 5 dự án hiện có: EDURA LMS, VERIS APP, FINSHIELD AI, STELLAR ODYSSEY, KINTRA. VIE PERFUME đã được thay từ 11/12. Works cũng không còn grid và filter cũ, nên filter chỉ có ở `video` và `3d`.
- **About và Skills của `ux`** giữ nguyên. Số liệu và pills trong brief chỉ thêm ở `video` và `3d`, vì About hiện tại không có hai phần này.
- **Hero của `ux` có thêm** bộ chọn mode và 2 CTA, vì brief yêu cầu. Chữ PORTFOLIO, năm 2026, nhịp 6 sang 7 và vị trí hố đen trong chữ O cuối không đổi.
- **Timecode, viewport overlay, wireframe** ngược với quy tắc 18/10 của Jue: không dùng yếu tố trông máy móc, công nghệ. Mình không dựng chúng ở vòng này và đưa vào buổi brainstorm để Jue quyết.

## 2. Ràng buộc chung

- Không em dash, không chữ dưới 14px, không bố cục kiểu AI làm sẵn (`npm run check:rules`).
- JSX, Tailwind CSS 4, GSAP qua `useGSAP` có cleanup, Zustand, alias `@/`, `useFrame` thay `setInterval`. Animation chỉ transform/opacity.
- Mọi chữ có key Vi và En. 3D chỉ nằm trong `src/3d/`.
- Các phần Jue đã duyệt không đổi: preloader, sóng chuyển chương, chuỗi tinh vân → dải sáng → Arp 273 → thiên hà hoa hồng, chuỗi Works → Contact.
- Đổi mode: không tạo canvas mới, không compile lại shader, không reset đường camera, không tải lại trang, tổng thời gian dưới 1,2 giây.
- Tương phản AA, vùng chạm tối thiểu 44px, tôn trọng `prefers-reduced-motion`.
- FPS của `video` và `3d` không thấp hơn `ux` quá 10% ở cùng tier. Lighthouse Performance từ 90 trên desktop.
- Không merge khi Jue chưa duyệt.

## 3. Mốc hiện tại (đo 24/12 trên `cdac2aa`)

| Hạng mục | Kết quả |
|:--|:--|
| `npm run build` | Đạt, 7,7 giây |
| `npm run lint` | 0 lỗi, 0 cảnh báo (tốt hơn mốc 0/2 trong brief, nên mốc mới là 0/0) |
| `npm run check:rules` | Đạt, 113 file |
| `tools/check-stores.mjs`, `tools/check-i18n-parity.mjs` | **Đang lỗi sẵn trên `main`**: cái đầu còn đòi màu `#050505` cũ, cái sau còn đòi câu chữ cũ về Saigon University. Sửa ở Task 6.1 |
| JS tải lần đầu (gzip) | Khoảng 297 kB cho giao diện, thêm khoảng 363 kB cho cảnh 3D |
| PWA tải trước | 68 file, 4,4 MB |
| FPS trên Intel UHD630, DPR1 | Số cũ ngày 14/10: plasma 37,8; collapse 17,6; Contact 16,8. **Chưa đo lại** sau đợt tối ưu 17/11 |
| Lighthouse | Chưa có số đo nào được ghi lại |

FPS và Lighthouse phải đo trên máy có GPU thật. Máy cloud của mình không có GPU, nên Task 6.1 tạo script đo để chạy trên máy Jue. Nếu chính `ux` chưa đạt 90 điểm, mình báo riêng thay vì tính lỗi cho mode mới.

## 4. Kiến trúc

### 4.1 Luồng dữ liệu

```mermaid
flowchart LR
  U["URL ?mode"] --> R["resolveMode"]
  L["localStorage"] --> R
  R --> S["useModeStore"]
  W["Mode Switcher"] --> S
  S --> T["useModeTransition<br/>1,05 giây"]
  T --> D["data-mode trên html<br/>token CSS"]
  T --> K["liveLook<br/>uniform hố đen"]
  T --> C["Section đổi nội dung"]
  M["modes.js"] --> C
  M --> K
```

### 4.2 Store và URL

```js
// src/data/modes.js
export const MODE_IDS = ['ux', 'video', '3d'];
export const DEFAULT_MODE = 'ux';
export const MODES = { ux: { id, token, look, published, cta, social, projects, skills, experience, cursor }, video: {…}, '3d': {…} };

// src/lib/modeUrl.js (hàm thuần, test được bằng node)
resolveMode({ search, stored, allowed }) // URL hợp lệ > localStorage hợp lệ > 'ux'
withMode(href, mode)                     // giữ path, hash và query khác; bỏ ?mode khi là 'ux'

// src/stores/useModeStore.js
{ mode, next, phase: 'idle' | 'out' | 'in', pending, error, setMode(id), commit(), settle() }
```

- `ux` không ghi `?mode` để URL chính thức gọn và SEO không đổi. `?mode=ux` vẫn được nhận.
- Đổi mode dùng `history.replaceState`, nên nút Back không phải đi qua từng lần đổi.
- `public/theme-init.js` đặt `data-mode` trước khi vẽ để không lóe sai màu.
- **Bẫy đã thấy trong code:** `navigateRoute()` và `pushMainAnchor()` tạo URL mới dạng `/#id`, sẽ làm mất `?mode`. Mọi chỗ tạo URL phải đi qua `withMode()`, và `useRouteStore.url` phải được cập nhật sau `replaceState`.
- Trang case study giữ `?mode` khi vào và ra, nhưng luôn dùng giao diện `ux` vì đó là nội dung của `ux`.
- Bấm mode khác khi đang chuyển: chạy nốt lần hiện tại rồi sang lựa chọn cuối cùng.

### 4.3 Token theo mode

Thêm ở `src/styles/globals.css` (file `src/index.css` đang import) các khối `[data-mode='video']` và `[data-mode='3d']`, chỉ ghi đè token gốc. Khối `:root` hiện tại chính là `ux`.

| Token | `ux` (hiện tại) | `video` (tạm) | `3d` (tạm) |
|:--|:--|:--|:--|
| `--bg-void` | `#07080D` | `#0B0807` | `#060A0D` |
| `--text-primary` | `#EDEBE3` (16,8:1) | `#F3ECE1` (17,0:1) | `#E4EEF1` (16,8:1) |
| `--text-secondary` | `#9D9B94` (7,2:1) | `#A79C90` (7,4:1) | `#8FA3AA` (7,6:1) |
| `--accent-default` | `#FFB25B` (11,2:1) | `#FF7A4D` (7,7:1) | `#7FD6CB` (11,7:1) |
| `--mode-radius` | `2px` | `0px` | `10px` |
| `--mode-ease`, `--mode-speed` | `expo.out`, 1 | `power4.inOut`, 0,8 | `sine.inOut`, 1,15 |
| `--font-display/body/label` | Unbounded, Space Grotesk, JetBrains Mono | như `ux` | như `ux` |

Màu của `video` và `3d` chỉ để thử kiến trúc; bản cuối chờ brainstorm. Font mới, nếu có, phải đủ dấu tiếng Việt, cài qua `@fontsource` và nằm trong gói tải riêng của mode.

Vài chỗ đang ghi cứng `#07080D` cần đổi sang token hoặc look: `.star-scrim`, nền About và Contact, `education.css`, màu nền `GalaxyScene`, `SKY` trong `PortalBridge`, `useThemeStore`.

### 4.4 Look preset của hố đen

`src/3d/data/modeLooks.js` giữ preset. `src/3d/utils/modeLook.js` có `mixLook(from, to, t, out)` và một object `liveLook` dùng chung. GSAP ghi tiến độ `t`, một `useFrame` chạy đầu khung hình trộn preset, các lớp khác chỉ đọc.

| Nhóm | Tham số | Cách nối vào code hiện tại | Giá trị `ux` |
|:--|:--|:--|:--|
| Đĩa bồi tụ | `ramp` (5 màu) | `diskPalette()` đọc `uDiskRamp[5]` thay cho `vec3` ghi cứng | đúng 5 màu hiện tại |
| Doppler | `doppler` | số mũ `pow(shift, 3.0)` thành `uDoppler` | 3,0 |
| Tốc độ xoáy | `spin` | nhân vào **bước tăng** `diskTime`, không đổi `DISK_SPIN` | 1 |
| Độ rộng lensing | `lens`, `aura` | hệ số Einstein của Hero và `CONTOUR_OPACITY` | 1; 1 |
| Hạt | `density`, `size`, `softness` | uniform ở `StarField`, `SpaceDust`; ẩn bớt theo `aSeed`, không tạo lại geometry | 1; 1; 0 |
| Bloom | `bloom` | nhân `intensity` qua ref của effect | 1 |
| Hậu kỳ | `grain`, `fringe`, `vignette` | cộng vào `FinaleGrade` đang có sẵn trong composer | 0 |
| Hậu kỳ | `tint`, `saturation`, `contrast` | một effect mới `ModeGrade`, gộp vào pass có sẵn | trung tính |
| Khung | `letterbox` | 2 dải DOM dùng `scaleY`, `aria-hidden` | 0 |

Ba lưu ý kỹ thuật:

- Đổi trực tiếp tốc độ xoáy trong shader sẽ làm đĩa nhảy góc, vì pha bằng tốc độ nhân tổng thời gian. Vì vậy chỉ đổi bước tăng thời gian.
- Lensing thật do ray tracing tính. Preset không sửa đường đi của tia, chỉ đổi phần quầng và độ cong chữ quanh nó. Nhờ vậy vùng cắt tối ưu của PR #18 vẫn đúng.
- Tier `low` không có hậu kỳ, nên trên điện thoại mode khác nhau bằng màu đĩa, hạt, token và letterbox. Grain, fringe và tint không có ở đó.

### 4.5 Chuyển cảnh đổi mode (1,05 giây)

| Thời điểm | DOM | Hố đen |
|:--|:--|:--|
| 0 đến 0,42s | Phần tử `[data-mode-swap]` trong khung nhìn co về tâm hố đen, gần đi trước | Phát một xung hấp dẫn từ tâm (dùng lại xung khi bấm chuột) |
| 0,42s | Đổi nội dung và `data-mode`, tính lại ScrollTrigger, về đúng chương và đúng tiến độ trong chương | |
| 0,10 đến 0,95s | | Look trộn từ cũ sang mới |
| 0,42 đến 1,05s | Nội dung mới tuôn ra từ tâm; Flip di chuyển dấu chọn trên Switcher | |

- PORTFOLIO, 2026, tên và hố đen đứng yên suốt chuyển cảnh.
- Không dùng `PortalBridge` vì nó gắn với vị trí cuộn Hero → About. Không dùng `RouteVeil` vì nó che kín màn hình.
- Phần riêng của mode được tải **trước** khi chuyển cảnh bắt đầu, và tải sớm khi hover hoặc focus vào lựa chọn. Tải lỗi thì ở lại mode cũ và báo qua `aria-live`.
- Vị trí cuộn được giữ theo chương và tiến độ, vì chiều cao section khác nhau giữa các mode.
- Reduced-motion: mờ dần 0,2 giây, look đổi ngay, hố đen đứng yên.

### 4.6 Chương Achievements trong bầu trời đã duyệt

Chèn một chương mới vào giữa Education và Experience dễ làm hỏng đoạn Arp 273 thành hoa hồng. Cách làm:

- Thêm chương `achievements` vào DOM, nhưng với bầu trời và camera nó là "Experience tại tiến độ 0": hàm `skyPose('achievements', p)` trả về `['experience', 0]`.
- Sóng chuyển chương vẫn chạy một lần ở cuối Education như cũ, mở ra Achievements. Bông hồng đứng đó làm nền, vẫn thở nhẹ. Sang Experience, camera đi tiếp đúng từ chỗ dừng.
- Sao băng ngẫu nhiên hiện lại trong chương này; sao chổi dẫn chuyện vẫn chỉ bắt đầu ở Experience.
- Bằng chứng không làm hỏng phần cũ: so camera, sóng, bảng màu và lớp trời của 10 chương cũ tại 101 mốc mỗi chương, trước và sau. Khác biệt duy nhất được phép là tên chương đích của sóng Education.

Nơi phải cập nhật theo: `STORY_CHAPTERS`, `NEXT`, `JOURNEY`, `cameraPath`, `useRouteStore` (danh sách chương hợp lệ và hash), `StarMapIndex` (thêm VIII, phím 1 đến 8), chú giải phím, `navigation.js`, `3d-lab`, câu "10 chương" trong mô tả Stellar Odyssey thành 11.

### 4.7 Section theo mode

| Section | `ux` | `video` và `3d` |
|:--|:--|:--|
| Nav, MenuOverlay | Thêm chỉ báo mode và nhóm đổi mode trong menu | như `ux` |
| Hero | Role, câu giá trị, 2 CTA, Switcher | Nội dung riêng qua i18n |
| About | Giữ nguyên | Giữ chân dung sao và bố cục; bio riêng, thêm số liệu và pills |
| Skills | Giữ nguyên | Đổi danh sách công cụ và bộ biểu tượng sao |
| Education | Giữ nguyên | Giữ nguyên |
| Achievements | Lọc theo `modes` | Lọc theo `modes` |
| Experience | 4 mục như hiện tại | Lọc theo cấu hình; nếu mode không có mục nào thì hiện đủ 4 |
| Works | Giữ nguyên | Gallery riêng, tải lazy |
| Contact, Footer | Giữ nguyên | Đổi danh sách link; link chưa có URL thì ẩn |

- **Works:** chòm sao vẫn được vẽ mờ phía sau gallery ở `video` và `3d`, vì sao chổi bay vào và vụ sáp nhập cuối trang đều bắt đầu từ các chòm này.
- **CTA "Tải CV / Showreel"** chỉ hiện khi file có thật. Trước đó Hero chỉ có "Xem Dự Án".
- **Switcher:** 3 ngôi sao trên một cung quỹ đạo mảnh ngay dưới chữ O, nhãn luôn hiện. Trên điện thoại là một hàng 3 nhãn dưới câu giá trị. Dùng `radiogroup`, phím mũi tên, Home, End.
- **Video:** preview là clip ngắn tự lưu; bản đầy đủ nhúng YouTube hoặc Vimeo, chỉ tải khi bấm. Không đưa file video lớn vào repo.
- **Xem `.glb`:** dùng một canvas phụ tải lazy trong lightbox, và tạm dừng canvas chính khi lightbox mở. Không dùng drei `View`, vì canvas chính nằm dưới nội dung, không nhận chuột và đang chạy qua EffectComposer; ghép vào đó buộc hố đen render tiếp trong lúc xem model.

### 4.8 Tách code và bundle

- Gói riêng: `src/modes/video/` và `src/modes/three/`, mỗi thư mục có `index.jsx` và chữ riêng `vi.json`, `en.json`, nạp cùng lúc với gói. Chữ dùng chung nằm ở `mode.*` và `achievements.*`.
- Ngân sách: JS tải lần đầu của `ux` tăng tối đa 12 kB gzip; mỗi gói mode tối đa 40 kB gzip, chưa tính trình xem `.glb`.
- **Bẫy đã thấy:** service worker đang tải trước mọi file `js` và `webp`, nên sẽ kéo cả nội dung của `video` và `3d` về máy mọi người xem. Phải loại gói mode và `public/media/` khỏi danh sách này.

## 5. File thêm và sửa

**Thêm**

| File | Vai trò |
|:--|:--|
| `src/data/modes.js`, `src/data/achievements.js` | Cấu hình mode; dữ liệu thành tựu |
| `src/lib/modeUrl.js`, `src/stores/useModeStore.js` | Đọc, ghi URL; trạng thái mode |
| `src/hooks/useModeTransition.js` | Timeline đổi mode |
| `src/3d/data/modeLooks.js`, `src/3d/utils/modeLook.js` | Preset và phép trộn |
| `src/3d/components/ModeLookDriver.jsx`, `ModeGrade.jsx` | Cập nhật mỗi khung hình; effect màu |
| `src/3d/utils/skyPose.js` | Ánh xạ chương Achievements vào bầu trời |
| `src/components/ui/ModeSwitcher.jsx`, `Letterbox.jsx`, `Lightbox.jsx` | Giao diện dùng chung |
| `src/components/sections/Achievements.jsx` | Chương mới |
| `src/modes/video/*`, `src/modes/three/*` | Nội dung tải lazy |
| `src/styles/mode.css`, `src/styles/achievements.css` | Kiểu riêng |
| `tools/check-modes.mjs`, `check-story.mjs`, `measure-fps.mjs` | Kiểm tự động và đo FPS |

**Sửa**

| Nhóm | File |
|:--|:--|
| Khung | `App.jsx`, `theme-init.js`, `vite.config.js`, `globals.css`, `index.css`, `package.json` |
| Route và điều hướng | `useRouteStore`, `navigation.js`, `Nav`, `MenuOverlay`, `StarMapIndex`, `Cursor` |
| 3D | `BlackHoleSystem`, `BlackHole`, `shaders/blackHole.js`, `FinaleGrade`, `GravitySpectrum`, `StarField`, `SpaceDust`, `GalaxyScene`, `PortalBridge` |
| Chương mới | `cameraPath`, `chapterWave`, `skyPath`, `shootingStars`, `3d-lab.jsx` |
| Section | `Hero`, `PortalHeading`, `About`, `Skills`, `Experience`, `Work`, `Contact` |
| Chữ và tài liệu | `vi.json`, `en.json`, `AGENTS.md`, `kế-hoạch.md`, file Excel |

## 6. Rủi ro

| Rủi ro | Mức | Cách chặn |
|:--|:--|:--|
| Mode `ux` bị lệch hình sau khi tách uniform | Cao | So ảnh từng pixel ở 10 pose trong 3d-lab, trước và sau, tại thời điểm cố định |
| Chèn Achievements làm giật đoạn trời đã duyệt | Cao | `skyPose` và test ở mục 4.6 |
| Khựng khi đổi mode do dựng lại nội dung và ScrollTrigger | Cao | Tải trước gói, chỉ đổi section cần đổi, đo tổng thời gian và long task |
| FPS giảm trên UHD630 | Trung bình | Không thêm render pass; hạt không nhiều hơn `ux`; đo từng tier |
| Hero chật ở 320px và màn hình thấp | Trung bình | Kiểm 320×568, 360×640, 1366×768, 844×390; khối chi tiết co trước, PORTFOLIO giữ cỡ |
| Compile shader khi đổi mode | Trung bình | Test `renderer.info.programs.length` không đổi |
| Nội dung placeholder lên trang thật | Trung bình | Cờ `published` và Q5 |
| Nêu công cụ Jue không dùng (Cinema 4D, Unreal...) | Trung bình | Chỉ gắn nhãn PLACEHOLDER đến khi Jue xác nhận từng công cụ |

**Review focus** (tình huống người xem dễ gặp, mỗi dòng có test ở task ghi kèm)

1. Mở link `?mode=video#work` lần đầu: tới đúng Works, đúng mode, không lóe `ux` (6.2).
2. Vào case study rồi bấm Back: mode và vị trí cuộn còn nguyên (6.2).
3. Bấm liên tiếp 3 mode thật nhanh: kết thúc ở lựa chọn cuối, không kẹt phần tử mờ (6.6).
4. Mất mạng khi tải gói mode: ở lại mode cũ, có thông báo (6.6).
5. Đổi ngôn ngữ ngay sau khi đổi mode: không hiện key thô, không nhảy chương (6.11).

## 7. Task Phase 6

Giờ là thời gian mình chạy, gồm build và chụp kiểm; chưa tính lúc chờ Jue. P0 là bắt buộc.

| # | Task | P | Giờ | Deps |
|:--|:--|:--:|:--:|:--|
| 6.0 | Kế hoạch này | P0 | xong | |
| | **GATE 1: Jue duyệt kế hoạch** | | | |
| 6.1 | Mốc đo và lưới an toàn | P0 | 1h | 6.0 |
| 6.2 | Mode state, URL, route | P0 | 1h | 6.1 |
| 6.3 | Token theo mode | P0 | 0,75h | 6.2 |
| 6.4 | Look preset hố đen | P0 | 1,5h | 6.1, 6.2 |
| 6.5 | Switcher, Hero, Nav, Menu | P0 | 1,5h | 6.3, Q4 |
| 6.6 | Chuyển cảnh đổi mode | P0 | 1,5h | 6.4, 6.5 |
| 6.7 | QA hạ tầng | P0 | 1h | 6.6 |
| 6.8 | Chương Achievements trong bầu trời | P0 | 1h | 6.1 |
| 6.9 | Section Achievements và lightbox | P0 | 1,5h | 6.8, Q2, Q3 |
| 6.10 | QA Achievements | P0 | 0,75h | 6.9 |
| 6.11 | Gói lazy; Skills, About, Experience, Contact theo mode | P0 | 1,5h | 6.6 |
| 6.12 | Works cho Video Editor | P1 | 1h | 6.11 |
| 6.13 | Works cho 3D Artist, trình xem `.glb` | P1 | 1,5h | 6.11 |
| 6.14 | QA cuối, tài liệu, bàn giao PR | P0 | 1,25h | 6.7, 6.10, 6.12, 6.13 |
| | **GATE 2: Jue duyệt, brainstorm art direction** | | | |
| | **Tổng** | | **khoảng 17h** | |

Mỗi task kết thúc bằng một commit, một dòng trong bảng Tiến độ của `AGENTS.md` và `outputs/task-6.x/verification.md`.

### 6.1 Mốc đo và lưới an toàn

- [ ] Sửa kỳ vọng cũ trong `check-stores.mjs` và `check-i18n-parity.mjs` cho khớp bản đã duyệt. Cả hai phải chạy đạt.
- [ ] Tạo `check-story.mjs`: lưu mốc 10 chương × 101 điểm từ `storyCameraPath`, `chapterWave`, `paletteWeights`, `skyLayers`; chạy lại phải khớp.
- [ ] Chụp 10 pose của 3d-lab ở `ux`, lưu làm ảnh gốc.
- [ ] Tạo `measure-fps.mjs`: mở trình duyệt có GPU, đo trung vị 10 giây tại Hero, Skills, Works, finale, Contact, xuất JSON. Xin phép Jue để chạy trên máy Jue, kèm Lighthouse desktop.
- [ ] Gộp các kiểm vào `npm run check`.
- [ ] Cập nhật `kế-hoạch.md`: mục 1 (Sections), mục 2 (dòng R5: màu riêng cho `video` và `3d`; `ux` giữ hổ phách đã duyệt), mục 10 (Phase 6), mục 12. Cập nhật Excel tương ứng.

### 6.2 Mode state, URL, route

- [ ] Viết `check-modes.mjs` trước, chạy phải lỗi:

```js
assert.equal(resolveMode({ search: '?mode=3d', stored: 'video', allowed: MODE_IDS }), '3d');
assert.equal(resolveMode({ search: '?mode=abc', stored: 'video', allowed: MODE_IDS }), 'video');
assert.equal(resolveMode({ search: '?mode=video', stored: null, allowed: ['ux'] }), 'ux');
assert.equal(resolveMode({ search: '', stored: null, allowed: MODE_IDS }), 'ux');
assert.equal(withMode('/#work', 'video'), '/?mode=video#work');
assert.equal(withMode('/projects/edura?ray=1', '3d'), '/projects/edura?ray=1&mode=3d');
assert.equal(withMode('/?mode=video#work', 'ux'), '/#work');
```

- [ ] Viết `modes.js`, `modeUrl.js`, `useModeStore.js`; nối `theme-init.js` và `useRouteStore`; localStorage dùng key `stellar-mode`.
- [ ] `published: false` cho `video` và `3d`. `vite.config.js` khai báo cờ mở mode nháp khi `VERCEL_ENV` khác `production`.
- [ ] Kiểm trên trình duyệt: Review focus 1 và 2, Back/Forward, tải lại trang, localStorage bị chặn.

### 6.3 Token theo mode

- [ ] Thêm 2 khối token ở mục 4.3 và `--bg-void-rgb`; thay các chỗ ghi cứng.
- [ ] Test: màu, font, radius tính được của mọi section ở `ux` giống trước.
- [ ] `check-modes.mjs` tính tương phản: chữ chính, chữ phụ và điểm nhấn từ 4,5:1 ở cả 3 mode.

### 6.4 Look preset hố đen

- [ ] Test trước: `mixLook(a, b, 0)` bằng `a`, `mixLook(a, b, 1)` bằng `b`, `out` không cấp phát mới; preset `ux` bằng đúng hằng số cũ.
- [ ] Đưa tham số ở mục 4.4 vào uniform; thêm `ModeLookDriver` và `ModeGrade`.
- [ ] Ảnh 10 pose ở `ux` khớp ảnh gốc từng pixel.
- [ ] Đổi qua lại 3 mode 5 vòng: số program, số pass và số canvas không đổi.

### 6.5 Switcher, Hero, Nav, Menu

- [ ] `ModeSwitcher` nhận `variant: 'hero' | 'menu'`; `role="radiogroup"`, `aria-label`, `aria-checked`, một điểm Tab, mũi tên, Home, End, focus ring theo token.
- [ ] Hero lấy role, câu giá trị và CTA từ `mode.<id>.*`. Nav có chỉ báo mode. Menu có nhóm đổi mode, nằm trong focus trap hiện có.
- [ ] Vị trí và cỡ PORTFOLIO, 2026 và điểm neo chữ O giống trước ở 6 khung hình trong mục 6.
- [ ] Preloader vẫn khóa hố đen đúng chữ O khi vào thẳng `?mode=video` hoặc `?mode=3d`.

### 6.6 Chuyển cảnh đổi mode

- [ ] `useModeTransition` theo bảng 4.5, chạy ở Hero và ở chương bất kỳ khi đổi từ menu.
- [ ] Test trình duyệt: từ lúc bấm tới `phase === 'idle'` dưới 1,2 giây; chương giữ nguyên và tiến độ lệch dưới 0,01; focus còn ở Switcher.
- [ ] Review focus 3 và 4. Reduced-motion không có dịch chuyển nào.
- [ ] `aria-live` đọc đúng một lần: "Đã chuyển sang chế độ Video Editor" / "Now in Video Editor mode".

### 6.7 QA hạ tầng

- [ ] Ma trận: 320, 390, 768, 1024, 1440, 1920px × 3 mode × chuyển động thường và giảm.
- [ ] `npm run build`, `lint`, `check`; so bundle với mục 3; đo FPS 3 mode.
- [ ] Gửi Jue ảnh 3 mode, rồi làm tiếp 6.8.

### 6.8 Chương Achievements trong bầu trời

- [ ] `skyPose(chapter, p)` cùng test: `skyPose('achievements', 0.7)` trả về `['experience', 0]`, chương khác giữ nguyên.
- [ ] Cập nhật các nơi ở cuối mục 4.6. `check-story.mjs` vẫn khớp cho 10 chương cũ.
- [ ] Test nối liền: camera ở cuối Education, suốt Achievements và đầu Experience trùng nhau.
- [ ] Hash `#achievements`, phím 1 đến 8, Back từ case study và cuộn ngược đều đúng.

### 6.9 Section Achievements và lightbox

- [ ] Mỗi mục trong `achievements.js`: `{ id, type: 'award' | 'certification' | 'credential', modes, date, issuer, link, image, verified }`. Chữ hiển thị ở `achievements.items.<id>`.
- [ ] Mục có `verified: false` hiện nhãn "Chờ xác nhận" ở preview và không hiện trên production.
- [ ] 3 nhóm trình bày dạng danh mục sao: hàng chữ lớn, năm và đơn vị cấp thẳng cột, hover nâng 4px. Không dùng lưới 3 thẻ giống nhau.
- [ ] `Lightbox`: thẻ `dialog`, giữ focus bên trong, Esc và bấm nền để đóng, trả focus về nút mở, khóa cuộn như MenuOverlay.
- [ ] Set piece sao sáng lên theo từng mục: chỉ làm sau khi có FPS, và bỏ nếu giảm quá 5%.

### 6.10 QA Achievements

- [ ] Ma trận như 6.7 cho Education, Achievements và Experience; kiểm bàn phím, trình đọc màn hình và Vi/En.

### 6.11 Gói lazy và section theo mode

- [ ] `loadMode(id)` nạp component và chữ, dùng chung một promise. Gói mode không nằm trong precache của `dist/sw.js`.
- [ ] Skills nhận danh sách công cụ theo mode. Premiere, After Effects và DaVinci dùng logo có sẵn. Blender, Cinema 4D, Substance và Unreal cần logo mới, tạm dùng tên chữ.
- [ ] About, Experience, Contact và CTA đọc theo `MODES[mode]`. Số cột mốc sao chổi theo số mục đang hiện.
- [ ] Mọi nội dung chưa thật ghi rõ "PLACEHOLDER". Review focus 5.

### 6.12 Works cho Video Editor

- [ ] Showreel ở đầu, lưới thumbnail bên dưới, filter theo tag. Hover hoặc focus phát preview (`muted`, `playsInline`, `preload="none"`), mỗi lúc một clip.
- [ ] Màn cảm ứng và reduced-motion chỉ hiện ảnh tĩnh. Lightbox có nút phát rõ, dừng video khi đóng.
- [ ] Cursor hiện PLAY.

### 6.13 Works cho 3D Artist

- [ ] Gallery masonry giữ thứ tự đọc của DOM, ảnh có kích thước sẵn nên không nhảy layout. Filter theo tag, lightbox xem lớn.
- [ ] Trình xem `.glb` tải khi bấm: xoay bằng chuột, chạm hoặc phím mũi tên, có ảnh thay thế khi không có WebGL.
- [ ] Mở và đóng 10 lần: canvas phụ được giải phóng, canvas chính chạy lại. Cursor hiện ORBIT cho model, VIEW cho ảnh.

### 6.14 QA cuối và bàn giao

- [ ] Ma trận đầy đủ, FPS theo tier, Lighthouse, so bundle, kiểm tương phản.
- [ ] Comment ngắn trong code: chỗ chỉnh token, chỉnh look, thêm hoặc bớt một mode.
- [ ] Cập nhật `AGENTS.md`, `kế-hoạch.md`, Excel. PR có link preview, ảnh 3 mode trên mobile và desktop, danh sách việc chờ art direction.

## 8. File Jue cần gửi

Không cần gửi trước GATE 1. Phần Achievements cần cho Task 6.9; phần còn lại cần trước khi mở mode cho người xem thật.

| Nhóm | Cần gì | Định dạng khuyến nghị |
|:--|:--|:--|
| Achievements | Ảnh chứng chỉ, năm, đơn vị cấp và link xác minh của từng mục; ngày thi IELTS | Ảnh hoặc PDF rõ nét; mình xuất WebP rộng 1600px, dưới 250 KB. Che số giấy tờ cá nhân |
| CV | File CV cho từng vai trò | PDF dưới 2 MB |
| Video | Showreel 60 đến 90 giây | Link YouTube hoặc Vimeo, kèm file gốc 1080p để cắt preview |
| Video | 6 đến 9 dự án: tên, vai trò, năm, tag, link | Thumbnail 16:9, 1600×900, WebP/AVIF dưới 200 KB |
| Video | Preview khi hover, 4 đến 6 giây, không tiếng | 960×540, MP4 H.264 và WebM, mỗi file dưới 1,5 MB |
| 3D | 8 đến 12 ảnh render | Cạnh dài 2400px, WebP/AVIF dưới 450 KB |
| 3D | 1 đến 3 model | `.glb` nén Meshopt hoặc Draco, dưới 3 MB, dưới 150.000 tam giác, texture tối đa 2K |
| Cả hai | Bio 2 đoạn, số liệu thật, danh sách công cụ thật sự dùng | Gửi dạng chat cũng được |
| Contact | Link Vimeo/YouTube và ArtStation | URL |

## 9. Để dành cho buổi brainstorm

- Bảng màu, font display và texture cuối của `video` và `3d`.
- Chất liệu đĩa bồi tụ và hậu kỳ của từng mode.
- Cách gợi chất điện ảnh và chất 3D mà không dùng timecode, HUD hay viewport overlay.
- Dáng cuối của Switcher và cách mode mới lan ra từ hố đen.
- Chế độ Light, nếu Jue vẫn muốn.
