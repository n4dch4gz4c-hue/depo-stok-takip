# Depo Stok Takip

Depo ürünleri, stok giriş/çıkış/sayım hareketleri ve kritik stok listesi. Arayüz Türkçe; tarihler Europe/Istanbul, sayılar Türkçe biçimdedir.

Stok, hareketlerden hesaplanır. Çıkış eldeki miktarın altına inemez. Minimum stok boşsa ürün kritik sayılmaz.

## Yerelde çalıştırma

```bash
npm install
npm run dev
```

Uygulama `http://127.0.0.1:3000` adresinde açılır.

`DATABASE_URL` tanımlı değilse veriler proje klasöründeki `.pglite/` içinde kalır. Bu klasör git’e eklenmez.

## Ortam değişkenleri

Değerleri repoya koymayın. Yerelde bir `.env` dosyası kullanın. Bu dosya `.gitignore` içindedir.

| Değişken | Ne için |
| --- | --- |
| `DATABASE_URL` | Uygulamanın Postgres veritabanı. Boşsa yerel PGlite kullanılır. |
| `XAI_API_KEY` | Fiş fotoğraflarını Grok ile okumak için xAI anahtarı. Boşsa fotoğraf okuma, makinede Tesseract varsa onunla yapılır. |

Anahtarın kendisini buraya yazmayın. xAI anahtarı [console.x.ai](https://console.x.ai) üzerinden alınır.
