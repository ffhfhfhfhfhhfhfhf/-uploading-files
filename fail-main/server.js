const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs').promises;

const app = express();
const PORT = 3000;

const UPLOAD_DIR = path.join(__dirname, 'public', 'uploads');


(async () => {
  try {
    await fs.access(UPLOAD_DIR);
  } catch {
    await fs.mkdir(UPLOAD_DIR, { recursive: true });
  }
})();


const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, UPLOAD_DIR); 
  },
  filename: (req, file, cb) => {
    
    const ext = path.extname(file.originalname);
    const basename = path.basename(file.originalname, ext).replace(/\s+/g, '_');
    const uniqueName = `${Date.now()}-${basename}${ext}`;
    cb(null, uniqueName);
  }
});


const fileFilter = (req, file, cb) => {
  const allowed = ['image/jpeg', 'image/png', 'image/gif'];
  if (allowed.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('❌ Только изображения: JPG, PNG, GIF'));
  }
};


const upload = multer({
  storage: storage,
  limits: {
    fileSize: 5 * 1024 * 1024, 
    files: 1
  },
  fileFilter: fileFilter
});


app.use(express.static('public'));


app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'views', 'index.html'));
});


app.post('/upload', upload.single('photo'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ message: 'Файл не выбран' });
  }
  res.json({
    message: 'OK',
    filename: req.file.filename,
    originalname: req.file.originalname,
    size: req.file.size
  });
});


app.get('/photos', async (req, res) => {
  try {
    const files = await fs.readdir(UPLOAD_DIR);
    const imageFiles = files.filter(f => /\.(jpe?g|png|gif)$/i.test(f));
    res.json(imageFiles);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Ошибка чтения папки' });
  }
});


app.get('/download/:filename', (req, res) => {
  const filename = req.params.filename;
  const filepath = path.join(UPLOAD_DIR, filename);

 
  const resolvedPath = path.resolve(filepath);
  const uploadDirResolved = path.resolve(UPLOAD_DIR);

  if (!resolvedPath.startsWith(uploadDirResolved)) {
    return res.status(403).json({ message: 'Доступ запрещён' });
  }


  fs.access(filepath)
    .then(() => {
    
      res.download(filepath, filename, (err) => {
        if (err) {
          if (err.code === 'ENOENT') {
            res.status(404).json({ message: 'Файл не найден' });
          } else {
            res.status(500).json({ message: 'Ошибка при скачивании' });
          }
        }
      });
    })
    .catch(() => {
      res.status(404).json({ message: 'Файл не найден' });
    });
});


app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ message: 'Файл слишком большой (макс. 5 МБ)' });
    }
    return res.status(400).json({ message: `Multer: ${err.message}` });
  }
  if (err.message && err.message.includes('Только изображения')) {
    return res.status(400).json({ message: err.message });
  }
  console.error(err);
  res.status(500).json({ message: 'Внутренняя ошибка сервера' });
});

// Запуск
app.listen(PORT, () => {
  console.log(`✅ Сервер запущен: http://localhost:${PORT}`);
  console.log(`📁 Папка загрузок: ${UPLOAD_DIR}`);
});