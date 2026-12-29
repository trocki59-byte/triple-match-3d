# Triple Match 3D

Tarayıcıda çalışan, 16 farklı 3D nesne, gerçekçi yığın fiziği, 7 yuvalı eşleştirme tepsisi, kombo sistemi ve 4 güçlendirici içeren 3D eşleştirme bulmaca oyunu.

## Özellikler

- **16 Farklı 3D Nesne**: Elma, donut, sarı ördek, altın yıldız, kahve kupası, hediye kutusu, mantar, zar, kristal, dondurma, roket, karpuz, kalp, cupcake, çalar saat ve kaktüs.
- **3D Yığın Fiziği ve 7 Yuvalı Tepsi**: Nesneler tahtaya yığın halinde düşer; seçilen nesneler parabolik animasyonla alt tepside eşleşen nesnelerin yanına yerleşir ve 3'lü eşleşme oluşunca parçacık efektleriyle patlar.
- **4 Güçlendirici**:
  - `Geri Al` (`Z`): Son seçilen nesneyi tahtaya geri gönderir.
  - `Mıknatıs` (`M`): 3 eşleşen nesneyi otomatik çekip temizler.
  - `Karıştır` (`S`): Tahtadaki 3D nesneleri havaya fırlatıp yeniden karıştırır.
  - `Dondur` (`F`): Geri sayımı 15 saniye durdurur.
- **Seviye ve İlerleme Sistemi**: Artan zorlukta seviyeler, kombo çarpanı, 3 yıldızlı değerlendirme ve tarayıcı içi en yüksek skor kaydı.

## Yerel Kurulum ve Çalıştırma

```bash
npm install
npm run build
npm start
```

Uygulama varsayılan olarak `http://localhost:8080` adresinde başlar. Geliştirme sunucusu için `npm run dev` komutunu kullanabilirsiniz.
