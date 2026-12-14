// ============================================================
// leaderboard-config.js — Online Global Liderlik Tablosu Ayarı
// ============================================================
// Oyunu web'e yayınladığında aşağıdaki İKİ seçenekten birini doldurman yeterli:
//
// SEÇENEK A (Önerilen — Ücretsiz Supabase):
//   backend/supabase_setup.sql dosyasını Supabase SQL Editor'da çalıştır,
//   sonra Project URL ve anon public key'ini aşağıya yapıştır.
//
// SEÇENEK B (Ücretsiz Cloudflare Workers + KV):
//   backend/leaderboard-worker.js dosyasını deploy et ve URL'ini aşağıya yapıştır.
//
// İkisi de boş bırakılırsa oyun otomatik olarak tarayıcı localStorage ile çalışır.

window.DEAD_FLOORS_SUPABASE = {
    url: '',      // Örn: 'https://xxxxx.supabase.co'
    anonKey: ''   // Örn: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...'
};

window.DEAD_FLOORS_LEADERBOARD_API = 'https://dead-floors-leaderboard.githubilhan.workers.dev';
