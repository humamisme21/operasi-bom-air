'use client';
// Tampilan game: papan posko (HUD), peta kanvas, dan kartu briefing/hasil.
// Semua gerakan dan angka diurus lib/game.js, komponen ini cuma menyiapkan elemennya.
import { useEffect } from 'react';
import { startGame } from '../lib/game';

export default function Game() {
  useEffect(() => startGame(), []);

  return (
    <div className="app">
      <header className="hud">
        <div className="brand">
          <svg width="38" height="38" viewBox="0 0 40 40" aria-hidden="true">
            <circle cx="20" cy="20" r="18" fill="#21503c" stroke="#0b1a12" strokeWidth="2.5" />
            <rect x="17" y="7" width="6" height="26" rx="3" fill="#ffcf3d" stroke="#0b1a12" strokeWidth="2" />
            <rect x="7" y="16" width="26" height="6" rx="3" fill="#e8452c" stroke="#0b1a12" strokeWidth="2" />
            <rect x="14" y="28" width="12" height="4" rx="2" fill="#e8452c" stroke="#0b1a12" strokeWidth="1.6" />
          </svg>
          <div><h1>Operasi Bom Air</h1><p>Posko Siaga Karhutla · Sektor 7</p></div>
        </div>
    
        <div className="score">
          <span className="lbl">Hektar selamat</span>
          <div className="big"><span id="saved">0</span> <small>/ <span id="total">0</span> ha</small></div>
          <div className="bar" aria-hidden="true"><i id="barSaved" style={{ width: '100%' }}></i><i id="barFire" style={{ width: 0 }}></i><i id="barBurnt" style={{ width: 0 }}></i></div>
        </div>
    
        <div className="mini">
          <div><span className="lbl">Terbakar</span><b id="burnt">0 ha</b></div>
          <div><span className="lbl">Titik api</span><b id="hot">0</b></div>
          <div><span className="lbl">Gelombang</span><b id="wave">1/4</b></div>
          <div><span className="lbl">Waktu</span><b id="time">0:00</b></div>
        </div>
    
        <div className="wind">
          <svg width="54" height="54" viewBox="-30 -30 60 60" aria-hidden="true">
            <circle r="26" fill="#eef7e3" stroke="#0b1a12" strokeWidth="3" />
            <g fontFamily="Baloo 2, system-ui, sans-serif" fontWeight="800" fontSize="9" fill="#14281d" textAnchor="middle">
              <text y="-15">U</text><text y="22">S</text><text x="18" y="3.5">T</text><text x="-18" y="3.5">B</text>
            </g>
            <g id="windArrow"><path d="M0 -19 L7 -5 L2.6 -5 L2.6 15 L-2.6 15 L-2.6 -5 L-7 -5Z" fill="#e8452c" stroke="#0b1a12" strokeWidth="2" strokeLinejoin="round" /></g>
          </svg>
          <div><span className="lbl">Angin ke</span><b id="windName">Timur</b><span className="spd" id="windSpd">20 km/j</span></div>
        </div>
    
        <div className="tank">
          <span className="lbl">Tangki air <span id="tankTxt">3/3</span></span>
          <div className="drops" id="drops"></div>
        </div>
    
        <div className="ctrl">
          <button className="btn alt" id="btnPause" type="button">Jeda</button>
          <button className="btn alt" id="btnSpeed" type="button">Kecepatan 1×</button>
          <button className="btn" id="btnNew" type="button">Peta baru</button>
        </div>
      </header>
    
      <main className="stage" id="stage">
        <canvas id="map" aria-label="Peta hutan. Klik untuk menjatuhkan bom air."></canvas>
        <div id="toast" role="status" aria-live="polite"></div>
        <div id="pauseBadge" hidden>DIJEDA</div>
        <div id="neighbor" role="status" aria-live="polite">
          <span className="face" aria-hidden="true">😅</span>
          <div><strong>Kabar dari tetangga</strong><p>lho, kok asapnya ke sini lagi?</p><small id="hazeTxt">Kiriman asap ke-1</small></div>
        </div>
    
        <div className="overlay" id="overlay">
          <section className="card" id="startCard">
            <p className="eyebrow">Briefing posko · Musim kemarau</p>
            <h2>Hotspot terpantau di Sektor 7</h2>
            <p>Api menjalar setiap detik searah angin. Terbangkan pesawat bom air dan selamatkan hektar hutan sebanyak mungkin sampai semua gelombang api padam.</p>
            <ul className="how">
              <li><b>Klik peta</b> untuk menjatuhkan bom air. Tangki memuat 3 siraman dan terisi ulang sendiri.</li>
              <li><b>Ikuti panah angin.</b> Siram bagian depan api yang searah angin supaya jalurnya terputus.</li>
              <li><b>Gambut</b> yang disiram masih membara. Siram sekali lagi sebelum menyala kembali.</li>
              <li><b>Area basah</b> tahan api selama 10 detik, cocok untuk membuat sekat.</li>
            </ul>
            <div className="legend">
              <span><i className="sw tree" />Hutan</span>
              <span><i className="sw grass" />Padang rumput, cepat terbakar</span>
              <span><i className="sw peat" />Gambut</span>
              <span><i className="sw water" />Sungai &amp; danau</span>
            </div>
            <p className="best" id="bestLine" hidden></p>
            <div className="row"><button className="btn big" id="btnStart" type="button">Mulai misi</button><span className="hint">Spasi: jeda · N: peta baru</span></div>
          </section>
    
          <section className="card" id="endCard" hidden>
            <div className="stars" id="stars"></div>
            <h2 id="endTitle">Hutan terselamatkan</h2>
            <p id="endText"></p>
            <dl className="res">
              <div><dt>Bom air</dt><dd id="rBombs">0</dd></div>
              <div><dt>Petak dipadamkan</dt><dd id="rOut">0</dd></div>
              <div><dt>Durasi misi</dt><dd id="rTime">0:00</dd></div>
              <div><dt>Kiriman asap</dt><dd id="rHaze">0</dd></div>
            </dl>
            <section className="board" id="board" hidden>
              <div className="board-head"><h3>🏆 Rekor kamu</h3><span className="badge" id="newRecord" hidden>✨ Rekor baru!</span></div>
              <ol id="boardList"></ol>
            </section>
            <button className="btn big" id="btnAgain" type="button">Misi baru</button>
          </section>
        </div>
      </main>
    
      <footer className="legend">
        <span><i className="sw tree" />Hutan</span>
        <span><i className="sw grass" />Rumput</span>
        <span><i className="sw peat" />Gambut</span>
        <span><i className="sw water" />Air</span>
        <span><i className="sw wet" />Basah</span>
        <span><i className="sw ash" />Hangus</span>
        <span><i className="sw border" />Batas negara</span>
        <span className="note">1 petak = 4 ha</span>
      </footer>
    </div>  );
}
