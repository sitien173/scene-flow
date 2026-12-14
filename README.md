# scene-flow: làm video có lời đọc cùng Claude

[![CI](https://github.com/sitien173/scene-flow/actions/workflows/ci.yml/badge.svg)](https://github.com/sitien173/scene-flow/actions/workflows/ci.yml)
[![License](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)

[English](README.EN.md)

scene-flow biến một kịch bản và một file giọng đọc thành video 9:16 cho TikTok, Reels và YouTube Shorts, hoặc video 16:9 cho YouTube. Hình ảnh, phụ đề và hiệu ứng âm thanh chạy khớp theo từng từ trong giọng đọc. Bạn mô tả video bằng lời bình thường, xem thử trên trình duyệt, rồi yêu cầu sửa cho tới khi ưng ý. Claude chỉ xuất file MP4 khi bạn yêu cầu.

## Nên chuẩn bị trước cho kênh

Chuẩn bị những thứ sau một lần, mọi video của kênh sẽ có cùng một dấu ấn. Thiếu thứ nào thì scene-flow dùng mặc định có sẵn, nên bạn vẫn làm được video đầu tiên ngay.

### 1. Logo kênh

Tạo logo bằng một công cụ tạo ảnh hoặc tự thiết kế. Nên có file SVG, hoặc PNG nền trong suốt, hình vuông. Logo hiện ở màn hình cuối mỗi video, cạnh tên kênh và câu slogan.

Claude không tự vẽ logo. Logo luôn lấy từ file bạn đưa. Chưa có logo thì màn hình cuối dùng tạm logo của template.

### 2. Giọng đọc

Chọn một giọng và giữ cố định cho mọi video của kênh. scene-flow hỗ trợ bốn nguồn giọng:

| Nguồn giọng | Cần chuẩn bị | Giọng mặc định |
|---|---|---|
| Tự thu giọng | Micro và một chỗ yên tĩnh. Đây là cách tạo dấu ấn rõ nhất. | Không có |
| Vibi, giọng ElevenLabs | Dòng `VIBI_API_KEY` trong `~/.config/scene-flow/.env`. Vibi tính credit theo số ký tự của kịch bản. | Quang Toan |
| ElevenLabs API | Dòng `ELEVENLABS_API_KEY` trong `~/.config/scene-flow/.env`. ElevenLabs tính credit theo số ký tự của kịch bản. | Quang Toan |
| VieNeu-TTS trên Google Colab | Lệnh `colab` đã đăng nhập tài khoản Google. Không tính phí theo ký tự, nhưng tốn compute unit của Colab. | Hải Đăng |

Chưa biết chọn giọng nào thì chỉ cần chọn nguồn giọng, scene-flow dùng giọng mặc định của nguồn đó. Muốn giọng AI giống giọng thật của bạn thì nhờ Claude nhái giọng từ một đoạn thu mẫu. Chỉ nhái giọng của chính bạn hoặc của người đã đồng ý. Cách chọn giọng chi tiết ở [Chọn giọng đọc](#2-giọng-đọc).

### 3. Âm thanh

Chọn một bài nhạc nền và mức hiệu ứng âm thanh riêng cho kênh. Nhạc nền đổi được sang bất kỳ bài nào, Claude tự đo và cân âm lượng dưới giọng đọc. Chỉ dùng nhạc bạn có quyền sử dụng. Nói rõ bạn muốn nhiều hay ít hiệu ứng.

Chọn hiệu ứng âm thanh và nhạc có giấy phép qua `media-use` hoặc `real-sfx`. Làm theo hướng dẫn âm thanh của series đã chọn và ghi nguồn âm thanh có giấy phép trong mô tả bài đăng.

### 4. Phong cách hình ảnh

Chọn template phong cách và series có sẵn cho mỗi video. Không có lựa chọn mặc định:

| Template và series | Phù hợp với |
|---|---|
| `tech-explainers/neon-vignettes` | Giải thích công nghệ 3D neon |
| `everyday-science/how-things-work` | Video giải thích khoa học 3D |
| `ai-workflow-explainers/tool-workflows` | Hướng dẫn công cụ AI và phần mềm |
| `paper-explainers/research-papers` | Giải thích bài báo khoa học và cơ chế AI bằng sơ đồ |

### 5. Hình ảnh và video thật

Dùng hình và video thật thay cho chữ. Tự quay màn hình khi thao tác công cụ. Claude cắt đoạn, chỉnh tốc độ và làm mờ dữ liệu riêng tư trong clip. Gửi link trang web để Claude chụp ảnh trang. Logo sản phẩm luôn lấy từ file chính thức. Với hình minh họa ý tưởng, Claude ưu tiên ảnh stock có giấy phép và chỉ tạo ảnh bằng AI khi không có ảnh stock phù hợp, qua server Colab hoặc công cụ tạo ảnh có sẵn trong phiên agent.

### 6. Thương hiệu và cách nói

Chọn tên kênh, câu slogan ở màn hình cuối, cách xưng hô với người xem, câu mở đầu hoặc câu kết cố định, và bộ hashtag cố định.

Lệnh `/scene-flow:channel` hỏi bạn các lựa chọn trên rồi ghi vào `AGENTS.md` của kênh, để Claude áp dụng cho mọi video sau. Xem [Làm video](#làm-video) và [Phong cách của bạn](#phong-cách-của-bạn).

## Cài đặt

Mở cửa sổ dòng lệnh và dán một dòng. Trình cài đặt kiểm tra từng công cụ trước và bỏ qua những gì máy đã có. Trước khi cài bất cứ thứ gì, nó hỏi bạn xác nhận.

Bạn cần cài sẵn ít nhất một coding agent: Claude Code, Codex, Pi, agy hoặc Antigravity IDE. Trình cài đặt không cài agent. Nếu không tìm thấy agent nào, nó dừng ngay từ đầu.

**Windows:** mở PowerShell và chạy:

```powershell
irm https://raw.githubusercontent.com/sitien173/scene-flow/main/install.ps1 | iex
```

**macOS và Linux:** mở Terminal và chạy:

```bash
curl -fsSL https://raw.githubusercontent.com/sitien173/scene-flow/main/install.sh | bash
```

Trình cài đặt chuẩn bị:

| Công cụ | Phiên bản |
|---|---|
| Git, trên Windows có kèm Git Bash | bất kỳ |
| Python, kèm gói numpy và Pillow | 3.10 trở lên |
| Node.js | 22 trở lên |
| FFmpeg | bất kỳ |
| Blender, không bắt buộc, để dựng nhân vật và mô hình 3D chi tiết | 4.2 trở lên |
| Plugin scene-flow, cho từng agent trên máy mà bạn đồng ý cài | mới nhất |

Cuối cùng, trình cài đặt đề nghị chạy bước kiểm tra HyperFrames. Bước này tải trình duyệt dùng để vẽ video. Khi xong, mở cửa sổ dòng lệnh mới và khởi động agent của bạn trong thư mục làm video.

Nhận dạng giọng nói và giọng AI chạy trên Google Colab, nên bạn cần một tài khoản Google. Cách thiết lập có trong [hướng dẫn sử dụng](USER-GUIDE.md#voiceover), bản tiếng Anh.

### Cập nhật

Trình cập nhật đưa scene-flow lên bản mới nhất cho từng agent đã cài nó. Agent nào chưa có scene-flow thì được bỏ qua. Mỗi agent in ra một dòng kết quả. Sau đó, khởi động lại các agent vừa được cập nhật.

**Windows:** mở PowerShell và chạy:

```powershell
irm https://raw.githubusercontent.com/sitien173/scene-flow/main/update.ps1 | iex
```

**macOS và Linux:** mở Terminal và chạy:

```bash
curl -fsSL https://raw.githubusercontent.com/sitien173/scene-flow/main/update.sh | bash
```

### Cài plugin bằng tay

Trình cài đặt tự thêm plugin cho các agent nó tìm thấy. Muốn tự thêm plugin thì cài các công cụ ở trên trước, rồi chạy:

| Agent | Lệnh |
|---|---|
| Claude Code | `claude plugin marketplace add sitien173/scene-flow` rồi `claude plugin install scene-flow@scene-flow` |
| Codex | `codex plugin marketplace add sitien173/scene-flow` rồi `codex plugin add scene-flow@scene-flow` |
| Pi | `pi install https://github.com/sitien173/scene-flow` |
| agy | `git clone https://github.com/sitien173/scene-flow` rồi `agy plugin install scene-flow` |
| Antigravity IDE | `git clone https://github.com/sitien173/scene-flow` rồi chạy `python install-agy-ide.py` trong thư mục vừa tải. Xem [Antigravity IDE](#antigravity-ide) |

Các lệnh ở phần dưới chỉ chạy trong Claude Code. Các skill tương ứng cũng chạy trong agy, Antigravity IDE và Codex.

#### Antigravity IDE

Nếu đã cài scene-flow bằng `agy plugin install`, Antigravity IDE đã tải plugin. Bỏ qua phần này. Script từ chối thư mục đó.

Nếu không, clone repository và chạy script cài đặt trong thư mục vừa tải. Cần Python 3.10 trở lên:

```bash
git clone https://github.com/sitien173/scene-flow
cd scene-flow
python install-agy-ide.py
```

Script sao chép plugin vào `~/.gemini/config/plugins/scene-flow` cho mọi workspace. Để chỉ cài cho một dự án, truyền thư mục dự án. Plugin sẽ nằm ở `<project>/.agents/plugins/scene-flow`:

```bash
python install-agy-ide.py --project <project>
```

Khởi động lại Antigravity IDE sau khi cài, cập nhật hoặc gỡ. Để cập nhật, pull bản clone và chạy lại lệnh:

```bash
git pull
python install-agy-ide.py
```

Để gỡ, thêm `--uninstall`. Với bản cài cho dự án, thêm `--project <project>`:

```bash
python install-agy-ide.py --uninstall
```

Script chỉ thay thế hoặc xóa thư mục do chính nó tạo. Kết quả là một dòng: `installed`, `updated`, `removed`, `not installed` hoặc `refused:` kèm lý do.

## Làm video

Yêu cầu coding agent tạo video có lời đọc và chọn template cùng series. Skill `style-sampling` dùng quy trình remix, hỏi định dạng và giọng đọc, rồi hướng dẫn viết kịch bản, lập storyboard, xem duyệt và render. Dùng `/scene-flow:new` trong Claude Code.

Với kênh, dùng `/scene-flow:channel` hoặc skill `scene-flow-channel`. Script của kênh nhận template và series, ví dụ:

```bash
./new-video.sh my-video "My video" everyday-science/how-things-work
```

Dự án cũ cần phiên bản trước. Thư mục kênh đã có cần bản mới của `new-video.sh` và `new-video.ps1` từ `skills/scene-flow-channel/templates/`. Thay placeholder thiết lập bằng đường dẫn tuyệt đối đến `skills/scene-flow` đã cài. Xem [bảng chuyển đổi trong hướng dẫn sử dụng](USER-GUIDE.md#migration-and-replacement-references) để biết tài liệu thay thế các lệnh và sub-agent đã xóa.

## Các lệnh

Claude Code cung cấp `new`, `channel`, `voice`, `align`, `build`, `render`, `publish` và `share` trong namespace `scene-flow`. Các host khác gọi skill tương ứng.

## Phong cách của bạn

Claude lưu phản hồi để không lặp lại lỗi. Sở thích áp dụng cho mọi video nằm trong `AGENTS.md` ở thư mục chứa các video; phản hồi cho một video nằm trong `CLAUDE.md` của video đó. Xem [Lưu phản hồi cho các video sau](USER-GUIDE.md#keeping-feedback-for-later-videos).

## Giấy phép

Mã nguồn và tài liệu dùng giấy phép [Apache-2.0](LICENSE); xem [NOTICE](NOTICE). Font dùng SIL Open Font License, biểu tượng từ [Lucide](https://lucide.dev), và logo thuộc về chủ sở hữu. Kiểm tra giấy phép âm thanh và hình nền trong [SOURCES.md](skills/scene-flow/assets/SOURCES.md) trước khi dùng thương mại. Âm thanh tải từ Openverse là CC0 hoặc CC BY; ghi nguồn âm thanh CC BY trong bài đăng.

## Đóng góp

Xem [CONTRIBUTING.md](CONTRIBUTING.md), [SECURITY.md](SECURITY.md) và [Code of Conduct](CODE_OF_CONDUCT.md).
