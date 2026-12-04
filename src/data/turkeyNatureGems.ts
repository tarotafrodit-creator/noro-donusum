import type { PlaceCategory } from '../types';

export interface NatureGem {
  id: string;
  name: string;
  category: PlaceCategory;
  lat: number;
  lon: number;
  subtitle: string;
}

export const TURKEY_NATURE_GEMS: NatureGem[] = [
  // Marmara
  { id: 'ng-sapanca', name: 'Sapanca Gölü', category: 'Göl & Su Kıyısı', lat: 40.7167, lon: 30.25, subtitle: 'Göl kenarı yürüyüş ve doğa kaçamağı' },
  { id: 'ng-belgrad', name: 'Belgrad Ormanı', category: 'Park & Doğa', lat: 41.1869, lon: 28.9722, subtitle: '6.5 km yürüyüş parkuru ve asırlık ağaçlar' },
  { id: 'ng-polonez', name: 'Polonezköy Tabiat Parkı', category: 'Tarih & Doğa Kaçamağı', lat: 41.1142, lon: 29.2111, subtitle: 'Orman yürüyüşü ve köy kahvaltısı rotası' },
  { id: 'ng-aydos', name: 'Aydos Ormanı ve Göleti', category: 'Göl & Su Kıyısı', lat: 40.9286, lon: 29.2564, subtitle: 'Şehir içinde gölet ve çam ormanı yürüyüşü' },
  { id: 'ng-omerli', name: 'Ömerli Baraj Gölü Çevresi', category: 'Göl & Su Kıyısı', lat: 41.0558, lon: 29.3653, subtitle: 'Sakin göl manzarası ve temiz hava' },
  { id: 'ng-sile', name: 'Şile Ayazma Plajı ve Feneri', category: 'Göl & Su Kıyısı', lat: 41.1786, lon: 29.6131, subtitle: 'Karadeniz kıyısı dalga sesi ve sahil yürüyüşü' },
  { id: 'ng-agva', name: 'Ağva Göksu Nehri ve Sahili', category: 'Göl & Su Kıyısı', lat: 41.1353, lon: 29.845, subtitle: 'Nehir kıyısı yürüyüş ve kano rotası' },
  { id: 'ng-riva', name: 'Riva Sahili ve Kalesi', category: 'Göl & Su Kıyısı', lat: 41.2244, lon: 29.2183, subtitle: 'Boğaz çıkışı sahil ve tarihi kale' },
  { id: 'ng-arboretum', name: 'Atatürk Arboretumu', category: 'Park & Doğa', lat: 41.1764, lon: 28.9844, subtitle: 'Göletli sessiz botanik bahçesi (fotoğraf & yürüyüş)' },
  { id: 'ng-emirgan', name: 'Emirgan Korusu', category: 'Park & Doğa', lat: 41.1086, lon: 29.0519, subtitle: 'Boğaz manzaralı koru, gölet ve köşkler' },
  { id: 'ng-buyukada', name: 'Büyükada Aya Yorgi ve Çamlık', category: 'Tarih & Doğa Kaçamağı', lat: 40.8586, lon: 29.1211, subtitle: 'Vapur yolculuğu + araçsız ada yürüyüşü' },
  { id: 'ng-heybeli', name: 'Heybeliada Değirmenburnu Tabiat Parkı', category: 'Park & Doğa', lat: 40.8789, lon: 29.0914, subtitle: 'Çam kokulu ada parkuru ve deniz manzarası' },
  { id: 'ng-ormanya', name: 'Ormanya Doğal Yaşam Parkı', category: 'Tarih & Doğa Kaçamağı', lat: 40.7136, lon: 30.0897, subtitle: 'Geniş orman yürüyüş yolları ve doğal yaşam alanı' },
  { id: 'ng-ballikayalar', name: 'Ballıkayalar Kanyonu Tabiat Parkı', category: 'Tarih & Doğa Kaçamağı', lat: 40.8303, lon: 29.5142, subtitle: 'Dere kenarı kanyon yürüyüşü ve kaya manzarası' },
  { id: 'ng-yuvacik', name: 'Yuvacık Barajı ve Dere Vadisi', category: 'Göl & Su Kıyısı', lat: 40.6625, lon: 29.9722, subtitle: 'Dağ eteğinde baraj gölü ve dere kenarı yürüyüşü' },
  { id: 'ng-masukiye', name: 'Maşukiye Şelaleleri ve Kartepe Eteği', category: 'Göl & Su Kıyısı', lat: 40.7019, lon: 30.145, subtitle: 'Şelale sesi eşliğinde orman yürüyüşü' },
  { id: 'ng-iznik', name: 'İznik Gölü Sahili', category: 'Göl & Su Kıyısı', lat: 40.4314, lon: 29.7133, subtitle: 'Tarihi surlar ve geniş göl gün batımı' },
  { id: 'ng-uluabat', name: 'Uluabat Gölü ve Gölyazı Yarımadası', category: 'Göl & Su Kıyısı', lat: 40.1672, lon: 28.6819, subtitle: 'Göl üzerinde tarihi yarımada ve sandal turu' },
  { id: 'ng-uludag', name: 'Uludağ Milli Parkı (Sarıalan)', category: 'Tarih & Doğa Kaçamağı', lat: 40.1328, lon: 29.1103, subtitle: 'Yüksek rakım çam ormanı ve serin dağ havası' },
  { id: 'ng-suuctu', name: 'Suuçtu Şelalesi Tabiat Parkı', category: 'Göl & Su Kıyısı', lat: 39.8878, lon: 28.3814, subtitle: '38 metreden dökülen şelale ve kayın ormanı' },
  { id: 'ng-manyas', name: 'Kuşcenneti Milli Parkı (Manyas Gölü)', category: 'Göl & Su Kıyısı', lat: 40.2372, lon: 28.0369, subtitle: 'Göl kıyısı kuş gözlem kuleleri ve doğa' },
  { id: 'ng-igneada', name: 'İğneada Longoz Ormanları Milli Parkı', category: 'Tarih & Doğa Kaçamağı', lat: 41.8389, lon: 27.9772, subtitle: 'Su basar ormanlar ve Mert Gölü kıyısı' },
  { id: 'ng-erikli', name: 'Erikli Şelalesi (Teşvikiye)', category: 'Göl & Su Kıyısı', lat: 40.5792, lon: 29.0764, subtitle: 'Çifte şelale ve orman içi yürüyüş parkuru' },
  { id: 'ng-sudusen', name: 'Sudüşen Şelalesi (Termal)', category: 'Göl & Su Kıyısı', lat: 40.5625, lon: 29.1311, subtitle: 'Serin şelale havuzu ve vadi manzarası' },
  { id: 'ng-buyukcekmece', name: 'Büyükçekmece Gölü Sahili', category: 'Göl & Su Kıyısı', lat: 41.0231, lon: 28.5736, subtitle: 'Göl kıyısı yürüyüş ve tarihi Mimar Sinan Köprüsü' },
  { id: 'ng-kilyos', name: 'Kilyos Sahili', category: 'Göl & Su Kıyısı', lat: 41.2489, lon: 29.0369, subtitle: 'Uzun kumsal yürüyüşü ve Karadeniz havası' },
  { id: 'ng-durusu', name: 'Terkos (Durusu) Gölü', category: 'Göl & Su Kıyısı', lat: 41.3186, lon: 28.5833, subtitle: 'Sakin tatlı su gölü ve orman çevresi' },

  // İç Anadolu & Batı Karadeniz
  { id: 'ng-abant', name: 'Abant Gölü Tabiat Parkı', category: 'Göl & Su Kıyısı', lat: 40.6056, lon: 31.2783, subtitle: 'Göl çevresi 7 km yürüyüş rotası' },
  { id: 'ng-yedigoller', name: 'Yedigöller Milli Parkı', category: 'Göl & Su Kıyısı', lat: 40.9419, lon: 31.7458, subtitle: 'Yedi heyelan gölü, şelale ve kayın ormanları' },
  { id: 'ng-golcuk-bolu', name: 'Gölcük Tabiat Parkı (Bolu)', category: 'Göl & Su Kıyısı', lat: 40.6542, lon: 31.6242, subtitle: 'Çam ormanı ortasında kartpostallık göl' },
  { id: 'ng-eymir', name: 'Eymir Gölü', category: 'Göl & Su Kıyısı', lat: 39.8256, lon: 32.8303, subtitle: 'Ankara’da 11 km göl çevresi yürüyüş ve bisiklet' },
  { id: 'ng-mogan', name: 'Mogan Gölü (Gölbaşı)', category: 'Göl & Su Kıyısı', lat: 39.7764, lon: 32.7931, subtitle: 'Göl kenarı ahşap yürüyüş yolları' },
  { id: 'ng-soguksu', name: 'Soğuksu Milli Parkı (Kızılcahamam)', category: 'Tarih & Doğa Kaçamağı', lat: 40.4614, lon: 32.6331, subtitle: 'Çam ormanı içinde yüksek oksijenli yürüyüş' },
  { id: 'ng-karagol-ank', name: 'Karagöl Tabiat Parkı (Çubuk)', category: 'Göl & Su Kıyısı', lat: 40.4094, lon: 32.9125, subtitle: 'Krater gölü çevresinde sakin yürüyüş' },
  { id: 'ng-tuzgolu', name: 'Tuz Gölü (Şereflikoçhisar Kıyısı)', category: 'Göl & Su Kıyısı', lat: 38.9436, lon: 33.4314, subtitle: 'Ayna yansımalı gün batımı yürüyüşü' },
  { id: 'ng-beysehir', name: 'Beyşehir Gölü Milli Parkı', category: 'Göl & Su Kıyısı', lat: 37.6744, lon: 31.7167, subtitle: 'Türkiye’nin en büyük tatlı su gölü ve adalar' },
  { id: 'ng-ihlara', name: 'Ihlara Vadisi', category: 'Tarih & Doğa Kaçamağı', lat: 38.2508, lon: 34.3039, subtitle: 'Melendiz Çayı boyunca 14 km kanyon yürüyüşü' },
  { id: 'ng-goreme', name: 'Göreme Açık Hava Müzesi ve Vadiler', category: 'Tarih & Doğa Kaçamağı', lat: 38.6403, lon: 34.8453, subtitle: 'Kızılçukur ve Güllüdere vadilerinde gün batımı' },
  { id: 'ng-musaozu', name: 'Musaözü Tabiat Parkı ve Göleti', category: 'Göl & Su Kıyısı', lat: 39.6967, lon: 30.3267, subtitle: 'Eskişehir yakınında orman içi gölet yürüyüşü' },
  { id: 'ng-sazova', name: 'Sazova Bilim Kültür ve Sanat Parkı', category: 'Park & Doğa', lat: 39.7606, lon: 30.4717, subtitle: 'Büyük göletli park ve yürüyüş alanı' },

  // Ege & Akdeniz
  { id: 'ng-salda', name: 'Salda Gölü Tabiat Parkı', category: 'Göl & Su Kıyısı', lat: 37.5472, lon: 29.6694, subtitle: 'Turkuaz krater gölü ve beyaz kumsal' },
  { id: 'ng-egirdir', name: 'Eğirdir Gölü ve Yeşilada', category: 'Göl & Su Kıyısı', lat: 37.8758, lon: 30.8506, subtitle: 'Göl kıyısı yarımada yürüyüşü' },
  { id: 'ng-kovada', name: 'Kovada Gölü Milli Parkı', category: 'Göl & Su Kıyısı', lat: 37.6431, lon: 30.8706, subtitle: 'Sakin göl ve orman patikaları' },
  { id: 'ng-bafa', name: 'Bafa Gölü Tabiat Parkı', category: 'Göl & Su Kıyısı', lat: 37.4983, lon: 27.4608, subtitle: 'Antik kalıntılarla iç içe göl kıyısı' },
  { id: 'ng-koycegiz', name: 'Köyceğiz Gölü Kordonu', category: 'Göl & Su Kıyısı', lat: 36.9578, lon: 28.6939, subtitle: 'Sakin göl kenarı yürüyüşü ve sazlıklar' },
  { id: 'ng-oludeniz', name: 'Ölüdeniz Lagünü ve Kıdrak Koyu', category: 'Göl & Su Kıyısı', lat: 36.5494, lon: 29.1156, subtitle: 'Turkuaz lagün ve çam gölgeleri' },
  { id: 'ng-saklikent', name: 'Saklıkent Kanyonu Milli Parkı', category: 'Tarih & Doğa Kaçamağı', lat: 36.4719, lon: 29.4036, subtitle: 'Buz gibi su içinde 18 km kanyon deneyimi' },
  { id: 'ng-yuvarlakcay', name: 'Yuvarlakçay Kanyonu', category: 'Göl & Su Kıyısı', lat: 36.9358, lon: 28.7989, subtitle: 'Çınar ağaçları altında serin dere yürüyüşü' },
  { id: 'ng-azmak', name: 'Akyaka Azmak Nehri', category: 'Göl & Su Kıyısı', lat: 37.0531, lon: 28.3272, subtitle: 'Cam gibi berrak nehir kıyısı' },
  { id: 'ng-dilek', name: 'Dilek Yarımadası Milli Parkı', category: 'Tarih & Doğa Kaçamağı', lat: 37.685, lon: 27.1536, subtitle: 'Orman ve berrak koyların buluştuğu yürüyüş rotası' },
  { id: 'ng-spil', name: 'Spil Dağı Milli Parkı', category: 'Tarih & Doğa Kaçamağı', lat: 38.5567, lon: 27.4342, subtitle: 'Yüksek yayla havası ve yılkı atları' },
  { id: 'ng-karagol-izmir', name: 'Karagöl Tabiat Parkı (Yamanlar)', category: 'Göl & Su Kıyısı', lat: 38.5564, lon: 27.2136, subtitle: 'İzmir tepelerinde çamlar arası göl' },
  { id: 'ng-kazdagi', name: 'Kazdağları (Hasanboğuldu ve Sütüven Şelalesi)', category: 'Göl & Su Kıyısı', lat: 39.635, lon: 26.9242, subtitle: 'Şelale, gölet ve yüksek oksijenli dağ ormanı' },
  { id: 'ng-duden', name: 'Düden Şelalesi (Yukarı Düden)', category: 'Göl & Su Kıyısı', lat: 36.9639, lon: 30.7267, subtitle: 'Mağara arkası şelale yürüyüşü' },
  { id: 'ng-kursunlu', name: 'Kurşunlu Şelalesi Tabiat Parkı', category: 'Göl & Su Kıyısı', lat: 37.0031, lon: 30.8211, subtitle: 'Kızılçam ormanı içinde 7 küçük gölet ve şelale' },
  { id: 'ng-manavgat', name: 'Manavgat Şelalesi', category: 'Göl & Su Kıyısı', lat: 36.8133, lon: 31.4547, subtitle: 'Geniş nehir şelalesi ve serin bahçeler' },
  { id: 'ng-koprulu', name: 'Köprülü Kanyon Milli Parkı', category: 'Tarih & Doğa Kaçamağı', lat: 37.1917, lon: 31.1806, subtitle: 'Roma köprüsü, kanyon ve turkuaz nehir' },
  { id: 'ng-kaputas', name: 'Kaputaş Plajı', category: 'Göl & Su Kıyısı', lat: 36.2292, lon: 29.4486, subtitle: 'Kanyon ağzında turkuaz koy' },

  // Karadeniz & Doğu
  { id: 'ng-uzungol', name: 'Uzungöl Tabiat Parkı', category: 'Göl & Su Kıyısı', lat: 40.6194, lon: 40.2956, subtitle: 'Sisli dağlar arasında göl yürüyüşü' },
  { id: 'ng-borcka', name: 'Borçka Karagöl Tabiat Parkı', category: 'Göl & Su Kıyısı', lat: 41.3878, lon: 41.8528, subtitle: 'Orman yansımasıyla ünlü heyelan gölü' },
  { id: 'ng-sumela', name: 'Altındere Vadisi ve Sümela', category: 'Tarih & Doğa Kaçamağı', lat: 40.6903, lon: 39.6583, subtitle: 'Kayalık vadi ve tarihi manastır rotası' },
  { id: 'ng-tortum', name: 'Tortum Şelalesi ve Gölü', category: 'Göl & Su Kıyısı', lat: 40.66, lon: 41.6625, subtitle: '48 metrelik şelale ve göl manzarası' },
  { id: 'ng-cildir', name: 'Çıldır Gölü', category: 'Göl & Su Kıyısı', lat: 41.045, lon: 43.255, subtitle: 'Geniş yüksek plato gölü' },
  { id: 'ng-vangolu', name: 'Van Gölü (Edremit / Akdamar Kıyısı)', category: 'Göl & Su Kıyısı', lat: 38.3408, lon: 43.0372, subtitle: 'Mavi göl kıyısı ve Akdamar Adası' },
  { id: 'ng-nemrut-bitlis', name: 'Nemrut Krater Gölü (Bitlis)', category: 'Göl & Su Kıyısı', lat: 38.6219, lon: 42.2408, subtitle: 'Dünyanın en büyük krater göllerinden biri' },
];
