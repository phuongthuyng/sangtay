import { Router } from 'express';
import multer from 'multer';
import { me, requireAuth } from '../lib/auth';
import { badRequest } from '../lib/http';
import { RateLimiter } from '../lib/rateLimit';
import { saveImage } from '../lib/storage';

export const uploadsRouter = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: 12 },
  fileFilter: (_req, file, cb) => cb(null, /^image\/(jpeg|png|webp|heic|heif)$/.test(file.mimetype)),
});

const uploadLimit = new RateLimiter(60, 60 * 60_000, 'Bạn đã tải lên quá nhiều ảnh.');

/** Nhận tối đa 12 ảnh (multipart "files"), nén bằng sharp rồi lưu lên Cloudinary (hoặc ổ đĩa khi chạy local) */
uploadsRouter.post('/', requireAuth, (req, _res, next) => { uploadLimit.take(me(req).id); next(); }, upload.array('files', 12), async (req, res) => {
  const files = (req.files as Express.Multer.File[] | undefined) ?? [];
  if (!files.length) throw badRequest('Chưa chọn ảnh hoặc định dạng ảnh không hỗ trợ');
  const folder = req.query.kind === 'avatar' ? 'avatars' : 'listings';
  const urls = await Promise.all(files.map((f) => saveImage(f.buffer, { folder, maxSize: folder === 'avatars' ? 512 : 1600 })));
  res.status(201).json({ urls });
});
