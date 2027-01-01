/* DentaCross v2.0 - Crisp Offline Inline SVG Clinical & Anatomy Diagrams (Unlabeled for Quiz Hints) */
window.DENTAL_DIAGRAMS = (function () {
  const glow = "#f43f5e";
  const cyan = "#06b6d4";
  const mint = "#10b981";
  const gold = "#f59e0b";

  function toothBase(highlight) {
    const enamelFill = highlight === "enamel" ? glow : "#e0f2fe";
    const dentinFill = highlight === "dentin" ? glow : "#fef3c7";
    const pulpFill = highlight === "pulp" ? glow : "#fb7185";
    const cemFill = highlight === "cementum" ? glow : "#cbd5e1";
    const gingFill = highlight === "gingiva" ? glow : "#fda4af";
    const pdlStroke = highlight === "pdl" ? glow : "#38bdf8";

    let extra = "";
    if (highlight === "crown") {
      extra = `<rect x="44" y="20" width="112" height="72" rx="12" fill="none" stroke="${glow}" stroke-width="4" stroke-dasharray="7 5"/>`;
    } else if (highlight === "root") {
      extra = `<rect x="52" y="92" width="96" height="90" rx="12" fill="none" stroke="${glow}" stroke-width="4" stroke-dasharray="7 5"/>`;
    } else if (highlight === "apex") {
      extra = `<circle cx="72" cy="176" r="14" fill="rgba(244,63,94,0.28)" stroke="${glow}" stroke-width="3.5"/><circle cx="128" cy="176" r="14" fill="rgba(244,63,94,0.28)" stroke="${glow}" stroke-width="3.5"/>`;
    } else if (highlight === "cej") {
      extra = `<line x1="38" y1="93" x2="162" y2="93" stroke="${glow}" stroke-width="5" stroke-linecap="round"/><circle cx="54" cy="93" r="6" fill="${glow}"/><circle cx="146" cy="93" r="6" fill="${glow}"/>`;
    } else if (highlight === "canal") {
      extra = `<path d="M84 92 Q78 135 72 174 M116 92 Q122 135 128 174" stroke="${gold}" stroke-width="9" fill="none" stroke-linecap="round"/>`;
    }

    return `
      <svg viewBox="0 0 200 200" class="diag-svg">
        <rect width="200" height="200" rx="18" fill="#0f172a"/>
        <!-- Alveolar bone -->
        <path d="M22 110 Q55 104 60 170 Q100 185 140 170 Q145 104 178 110 L178 190 L22 190 Z" fill="#334155"/>
        <!-- PDL outline -->
        <path d="M56 96 Q54 148 70 178 L80 176 Q88 134 100 128 Q112 134 120 176 L130 178 Q146 148 144 96 Z" fill="none" stroke="${pdlStroke}" stroke-width="${highlight === "pdl" ? 8 : 3.5}"/>
        <!-- Cementum / Root outer -->
        <path d="M58 92 Q56 145 72 176 Q78 176 80 162 Q86 126 100 124 Q114 126 120 162 Q122 176 128 176 Q144 145 142 92 Z" fill="${cemFill}"/>
        <!-- Enamel crown outer -->
        <path d="M52 92 Q46 58 58 34 Q72 18 90 30 Q100 36 110 30 Q128 18 142 34 Q154 58 148 92 Z" fill="${enamelFill}" stroke="#94a3b8" stroke-width="1.5"/>
        <!-- Dentin inner -->
        <path d="M64 92 Q60 62 70 44 Q82 32 100 44 Q118 32 130 44 Q140 62 136 92 Q132 136 126 168 L119 166 Q112 124 100 118 Q88 124 81 166 L74 168 Q68 136 64 92 Z" fill="${dentinFill}"/>
        <!-- Pulp chamber & canals -->
        <path d="M80 92 Q78 68 88 58 Q100 66 112 58 Q122 68 120 92 Q122 130 126 168 L120 168 Q112 120 100 108 Q88 120 80 168 L74 168 Q78 130 80 92 Z" fill="${pulpFill}"/>
        <!-- Gingiva collar -->
        <path d="M22 98 Q42 84 62 96 L62 114 L22 114 Z M178 98 Q158 84 138 96 L138 114 L178 114 Z" fill="${gingFill}" opacity="0.92"/>
        ${extra}
      </svg>`;
  }

  function archBase(highlight) {
    const teeth = [
      { id: "molar", x: 34, y: 128, r: 16, lbl: "M" },
      { id: "premolar", x: 46, y: 90, r: 12, lbl: "P" },
      { id: "canine", x: 64, y: 60, r: 11, lbl: "C" },
      { id: "incisor", x: 87, y: 44, r: 10, lbl: "I" },
      { id: "incisor", x: 113, y: 44, r: 10, lbl: "I" },
      { id: "canine", x: 136, y: 60, r: 11, lbl: "C" },
      { id: "premolar", x: 154, y: 90, r: 12, lbl: "P" },
      { id: "molar", x: 166, y: 128, r: 16, lbl: "M" },
    ];
    let gapLine = "";
    if (highlight === "diastema") {
      gapLine = `<rect x="97" y="28" width="6" height="32" rx="2" fill="${glow}"/>`;
    }
    let arrow = "";
    if (highlight === "mesial") {
      arrow = `<line x1="100" y1="20" x2="100" y2="175" stroke="${cyan}" stroke-width="2" stroke-dasharray="5 5"/>
               <path d="M150 90 L108 55" stroke="${glow}" stroke-width="4" marker-end="url(#arr)"/>
               <defs><marker id="arr" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 Z" fill="${glow}"/></marker></defs>`;
    } else if (highlight === "distal") {
      arrow = `<line x1="100" y1="20" x2="100" y2="175" stroke="${cyan}" stroke-width="2" stroke-dasharray="5 5"/>
               <path d="M110 55 L154 116" stroke="${glow}" stroke-width="4" marker-end="url(#arr)"/>
               <defs><marker id="arr" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 Z" fill="${glow}"/></marker></defs>`;
    } else if (highlight === "buccal") {
      arrow = `<path d="M14 110 Q20 100 32 108" stroke="${glow}" stroke-width="5" fill="none" stroke-linecap="round"/><circle cx="16" cy="110" r="8" fill="${glow}" opacity="0.35"/>`;
    } else if (highlight === "lingual") {
      arrow = `<ellipse cx="100" cy="130" rx="34" ry="38" fill="rgba(244,63,94,0.3)" stroke="${glow}" stroke-width="3"/><path d="M100 92 L100 66" stroke="${glow}" stroke-width="4" stroke-linecap="round"/>`;
    }

    const shapes = teeth.map((t) => {
      const hit = highlight === t.id;
      const dx = highlight === "diastema" ? (t.x < 100 ? -6 : 6) : 0;
      return `<circle cx="${t.x + dx}" cy="${t.y}" r="${t.r}" fill="${hit ? glow : "#e2e8f0"}" stroke="${hit ? "#fde047" : "#475569"}" stroke-width="${hit ? 3.5 : 1.5}"/>`;
    }).join("");

    return `
      <svg viewBox="0 0 200 185" class="diag-svg">
        <rect width="200" height="185" rx="18" fill="#0f172a"/>
        <path d="M22 145 Q22 28 100 28 Q178 28 178 145" fill="none" stroke="#334155" stroke-width="26" stroke-linecap="round"/>
        ${shapes}
        ${gapLine}
        ${arrow}
      </svg>`;
  }

  function xrayBase(kind) {
    let overlay = "";
    if (kind === "caries") {
      overlay = `<circle cx="96" cy="70" r="14" fill="#020617" stroke="${glow}" stroke-width="3"/><path d="M120 40 L108 58" stroke="${glow}" stroke-width="3.5" stroke-linecap="round"/>`;
    } else if (kind === "abscess") {
      overlay = `<ellipse cx="100" cy="156" rx="26" ry="20" fill="#020617" stroke="${glow}" stroke-width="3.5" stroke-dasharray="6 4"/>`;
    } else if (kind === "impacted") {
      return `
        <svg viewBox="0 0 200 180" class="diag-svg">
          <rect width="200" height="180" rx="18" fill="#090d16"/>
          <rect x="0" y="96" width="200" height="84" fill="#1e293b" opacity="0.7"/>
          <!-- Upright 2nd molar -->
          <rect x="46" y="54" width="46" height="44" rx="12" fill="#e2e8f0" opacity="0.88"/>
          <rect x="52" y="94" width="14" height="58" rx="6" fill="#cbd5e1" opacity="0.75"/>
          <rect x="72" y="94" width="14" height="58" rx="6" fill="#cbd5e1" opacity="0.75"/>
          <!-- Horizontal impacted 3rd molar -->
          <g transform="translate(132 106) rotate(-78)">
            <rect x="-24" y="-34" width="48" height="42" rx="12" fill="#fde047" opacity="0.95" stroke="${glow}" stroke-width="3"/>
            <rect x="-18" y="4" width="13" height="46" rx="5" fill="#cbd5e1"/>
            <rect x="5" y="4" width="13" height="46" rx="5" fill="#cbd5e1"/>
          </g>
        </svg>`;
    } else if (kind === "implant") {
      return `
        <svg viewBox="0 0 200 190" class="diag-svg">
          <rect width="200" height="190" rx="18" fill="#090d16"/>
          <rect x="0" y="92" width="200" height="98" fill="#334155" opacity="0.65"/>
          <!-- Adjacent teeth -->
          <rect x="18" y="42" width="42" height="52" rx="12" fill="#94a3b8" opacity="0.55"/>
          <rect x="140" y="42" width="42" height="52" rx="12" fill="#94a3b8" opacity="0.55"/>
          <!-- Implant screw fixture -->
          <rect x="86" y="96" width="28" height="72" rx="6" fill="#38bdf8" stroke="#fff" stroke-width="1.5"/>
          <path d="M84 108 H116 M84 120 H116 M84 132 H116 M84 144 H116 M84 156 H116" stroke="#0f172a" stroke-width="3"/>
          <!-- Abutment -->
          <polygon points="88,76 112,76 116,96 84,96" fill="#fde047"/>
          <!-- Crown -->
          <rect x="74" y="34" width="52" height="44" rx="14" fill="#f8fafc" stroke="${glow}" stroke-width="3"/>
        </svg>`;
    } else if (kind === "bitewing") {
      return `
        <svg viewBox="0 0 200 170" class="diag-svg">
          <rect width="200" height="170" rx="18" fill="#020617" stroke="#334155" stroke-width="4"/>
          <g fill="#cbd5e1" opacity="0.82">
            <rect x="20" y="28" width="36" height="46" rx="10"/><rect x="62" y="28" width="36" height="46" rx="10"/><rect x="104" y="28" width="36" height="46" rx="10"/><rect x="146" y="28" width="34" height="46" rx="10"/>
            <rect x="20" y="96" width="36" height="46" rx="10"/><rect x="62" y="96" width="36" height="46" rx="10"/><rect x="104" y="96" width="36" height="46" rx="10"/><rect x="146" y="96" width="34" height="46" rx="10"/>
          </g>
          <rect x="0" y="79" width="200" height="12" fill="rgba(6,182,212,0.22)"/>
          <circle cx="99" cy="52" r="7" fill="#020617" stroke="${glow}" stroke-width="2.5"/>
        </svg>`;
    } else if (kind === "furcation") {
      return `
        <svg viewBox="0 0 200 190" class="diag-svg">
          <rect width="200" height="190" rx="18" fill="#090d16"/>
          <path d="M56 36 H144 Q152 36 150 86 H50 Q48 36 56 36 Z" fill="#e2e8f0" opacity="0.9"/>
          <rect x="58" y="86" width="22" height="78" rx="9" fill="#cbd5e1"/>
          <rect x="120" y="86" width="22" height="78" rx="9" fill="#cbd5e1"/>
          <path d="M0 124 H76 Q100 144 124 124 H200 V190 H0 Z" fill="#334155" opacity="0.72"/>
          <circle cx="100" cy="108" r="20" fill="rgba(244,63,94,0.3)" stroke="${glow}" stroke-width="3.5" stroke-dasharray="5 4"/>
        </svg>`;
    } else if (kind === "post") {
      return `
        <svg viewBox="0 0 200 190" class="diag-svg">
          <rect width="200" height="190" rx="18" fill="#090d16"/>
          <rect x="66" y="34" width="68" height="52" rx="14" fill="#e2e8f0" opacity="0.9"/>
          <path d="M74 86 H126 L114 172 H86 Z" fill="#cbd5e1" opacity="0.78"/>
          <rect x="92" y="54" width="16" height="86" rx="4" fill="#fde047" stroke="${glow}" stroke-width="2.5"/>
          <rect x="95" y="138" width="10" height="30" rx="3" fill="#fb7185"/>
        </svg>`;
    } else if (kind === "gutta") {
      return `
        <svg viewBox="0 0 200 190" class="diag-svg">
          <rect width="200" height="190" rx="18" fill="#090d16"/>
          <path d="M56 32 H144 Q152 32 148 84 H52 Q48 32 56 32 Z" fill="#cbd5e1" opacity="0.8"/>
          <path d="M62 84 H92 L82 172 H68 Z" fill="#94a3b8" opacity="0.7"/>
          <path d="M108 84 H138 L132 172 H118 Z" fill="#94a3b8" opacity="0.7"/>
          <path d="M76 58 L75 168" stroke="#f8fafc" stroke-width="7" stroke-linecap="round"/>
          <path d="M124 58 L125 168" stroke="#f8fafc" stroke-width="7" stroke-linecap="round"/>
          <circle cx="75" cy="118" r="16" fill="none" stroke="${glow}" stroke-width="3" stroke-dasharray="5 3"/>
        </svg>`;
    }

    return `
      <svg viewBox="0 0 200 190" class="diag-svg">
        <rect width="200" height="190" rx="18" fill="#090d16"/>
        <rect x="0" y="92" width="200" height="98" fill="#334155" opacity="0.58"/>
        <rect x="66" y="34" width="68" height="58" rx="14" fill="#e2e8f0" opacity="0.9"/>
        <path d="M74 92 H126 L114 156 H86 Z" fill="#cbd5e1" opacity="0.8"/>
        ${overlay}
      </svg>`;
  }

  function orthoBase(kind) {
    if (kind === "braces") {
      return `
        <svg viewBox="0 0 200 150" class="diag-svg">
          <rect width="200" height="150" rx="18" fill="#0f172a"/>
          <g fill="#f8fafc">
            <rect x="16" y="42" width="38" height="64" rx="10"/><rect x="59" y="38" width="38" height="72" rx="10"/><rect x="103" y="38" width="38" height="72" rx="10"/><rect x="146" y="42" width="38" height="64" rx="10"/>
          </g>
          <line x1="10" y1="74" x2="190" y2="74" stroke="${cyan}" stroke-width="4"/>
          <g fill="#94a3b8" stroke="${glow}" stroke-width="2">
            <rect x="27" y="65" width="16" height="18" rx="3"/><rect x="70" y="65" width="16" height="18" rx="3"/><rect x="114" y="65" width="16" height="18" rx="3"/><rect x="157" y="65" width="16" height="18" rx="3"/>
          </g>
        </svg>`;
    }
    if (kind === "overjet") {
      return `
        <svg viewBox="0 0 200 170" class="diag-svg">
          <rect width="200" height="170" rx="18" fill="#0f172a"/>
          <path d="M128 24 Q142 64 126 98 L108 98 Q112 64 102 24 Z" fill="#f8fafc"/>
          <path d="M74 148 Q68 106 74 78 L92 78 Q92 110 98 148 Z" fill="#cbd5e1"/>
          <line x1="92" y1="88" x2="128" y2="88" stroke="${glow}" stroke-width="5"/>
          <circle cx="92" cy="88" r="4" fill="${glow}"/><circle cx="128" cy="88" r="4" fill="${glow}"/>
        </svg>`;
    }
    if (kind === "overbite") {
      return `
        <svg viewBox="0 0 200 170" class="diag-svg">
          <rect width="200" height="170" rx="18" fill="#0f172a"/>
          <rect x="96" y="24" width="26" height="86" rx="11" fill="#f8fafc"/>
          <rect x="86" y="62" width="24" height="86" rx="11" fill="#cbd5e1"/>
          <line x1="138" y1="62" x2="138" y2="110" stroke="${glow}" stroke-width="5" stroke-linecap="round"/>
          <line x1="126" y1="62" x2="146" y2="62" stroke="${glow}" stroke-width="3"/>
          <line x1="126" y1="110" x2="146" y2="110" stroke="${glow}" stroke-width="3"/>
        </svg>`;
    }
    if (kind === "crossbite") {
      return `
        <svg viewBox="0 0 200 170" class="diag-svg">
          <rect width="200" height="170" rx="18" fill="#0f172a"/>
          <rect x="82" y="28" width="26" height="62" rx="10" fill="#f8fafc"/>
          <rect x="98" y="84" width="26" height="62" rx="10" fill="#cbd5e1" stroke="${glow}" stroke-width="3"/>
        </svg>`;
    }
    // openbite
    return `
      <svg viewBox="0 0 200 170" class="diag-svg">
        <rect width="200" height="170" rx="18" fill="#0f172a"/>
        <rect x="30" y="24" width="32" height="44" rx="10" fill="#f8fafc"/><rect x="68" y="24" width="32" height="44" rx="10" fill="#f8fafc"/><rect x="106" y="24" width="32" height="44" rx="10" fill="#f8fafc"/><rect x="144" y="24" width="30" height="44" rx="10" fill="#f8fafc"/>
        <rect x="30" y="102" width="32" height="44" rx="10" fill="#cbd5e1"/><rect x="68" y="102" width="32" height="44" rx="10" fill="#cbd5e1"/><rect x="106" y="102" width="32" height="44" rx="10" fill="#cbd5e1"/><rect x="144" y="102" width="30" height="44" rx="10" fill="#cbd5e1"/>
        <rect x="62" y="72" width="76" height="26" rx="8" fill="rgba(244,63,94,0.3)" stroke="${glow}" stroke-width="3" stroke-dasharray="5 3"/>
      </svg>`;
  }

  function prosthBase(kind) {
    if (kind === "veneer") {
      return `
        <svg viewBox="0 0 200 175" class="diag-svg">
          <rect width="200" height="175" rx="18" fill="#0f172a"/>
          <path d="M84 36 Q116 36 126 88 Q128 136 106 144 L80 144 Q74 88 84 36 Z" fill="#fef3c7"/>
          <path d="M62 38 Q78 36 82 92 Q80 132 66 138 Z" fill="#ffffff" stroke="${glow}" stroke-width="3.5"/>
          <path d="M40 88 H58" stroke="${mint}" stroke-width="4" stroke-linecap="round"/>
        </svg>`;
    }
    // bridge or pontic
    const isPontic = kind === "pontic";
    return `
      <svg viewBox="0 0 200 170" class="diag-svg">
        <rect width="200" height="170" rx="18" fill="#0f172a"/>
        <rect x="0" y="96" width="200" height="74" fill="#fda4af" opacity="0.28"/>
        <rect x="26" y="46" width="44" height="52" rx="11" fill="${isPontic ? "#cbd5e1" : "#f8fafc"}" stroke="${isPontic ? "none" : cyan}" stroke-width="3"/>
        <rect x="40" y="98" width="16" height="52" rx="6" fill="#94a3b8"/>
        <rect x="130" y="46" width="44" height="52" rx="11" fill="${isPontic ? "#cbd5e1" : "#f8fafc"}" stroke="${isPontic ? "none" : cyan}" stroke-width="3"/>
        <rect x="144" y="98" width="16" height="52" rx="6" fill="#94a3b8"/>
        <!-- Suspended pontic -->
        <rect x="78" y="46" width="44" height="46" rx="12" fill="${isPontic ? glow : "#fde047"}" stroke="#fff" stroke-width="2.5"/>
        <line x1="70" y1="68" x2="78" y2="68" stroke="#fff" stroke-width="5"/>
        <line x1="122" y1="68" x2="130" y2="68" stroke="#fff" stroke-width="5"/>
      </svg>`;
  }

  function perioPocket() {
    return `
      <svg viewBox="0 0 200 190" class="diag-svg">
        <rect width="200" height="190" rx="18" fill="#0f172a"/>
        <rect x="86" y="34" width="66" height="132" rx="22" fill="#e2e8f0"/>
        <path d="M24 72 Q68 62 76 92 L76 178 H24 Z" fill="#fb7185" opacity="0.88"/>
        <line x1="78" y1="24" x2="78" y2="128" stroke="${gold}" stroke-width="5" stroke-linecap="round"/>
        <path d="M74 60 H82 M74 78 H82 M74 96 H82 M74 114 H82" stroke="#0f172a" stroke-width="2.5"/>
        <rect x="76" y="78" width="10" height="50" rx="3" fill="${glow}" opacity="0.5"/>
      </svg>`;
  }

  const MAP = {
    tooth_enamel: () => toothBase("enamel"),
    tooth_dentin: () => toothBase("dentin"),
    tooth_pulp: () => toothBase("pulp"),
    tooth_cementum: () => toothBase("cementum"),
    tooth_crown: () => toothBase("crown"),
    tooth_root: () => toothBase("root"),
    tooth_apex: () => toothBase("apex"),
    tooth_pdl: () => toothBase("pdl"),
    tooth_cej: () => toothBase("cej"),
    tooth_gingiva: () => toothBase("gingiva"),
    endo_canal: () => toothBase("canal"),
    endo_gutta: () => xrayBase("gutta"),
    arch_incisor: () => archBase("incisor"),
    arch_canine: () => archBase("canine"),
    arch_premolar: () => archBase("premolar"),
    arch_molar: () => archBase("molar"),
    arch_mesial: () => archBase("mesial"),
    arch_distal: () => archBase("distal"),
    arch_buccal: () => archBase("buccal"),
    arch_lingual: () => archBase("lingual"),
    arch_diastema: () => archBase("diastema"),
    xray_caries: () => xrayBase("caries"),
    xray_abscess: () => xrayBase("abscess"),
    xray_impacted: () => xrayBase("impacted"),
    xray_bitewing: () => xrayBase("bitewing"),
    xray_implant: () => xrayBase("implant"),
    xray_furcation: () => xrayBase("furcation"),
    xray_post: () => xrayBase("post"),
    ortho_overjet: () => orthoBase("overjet"),
    ortho_overbite: () => orthoBase("overbite"),
    ortho_crossbite: () => orthoBase("crossbite"),
    ortho_openbite: () => orthoBase("openbite"),
    ortho_braces: () => orthoBase("braces"),
    prosth_bridge: () => prosthBase("bridge"),
    prosth_pontic: () => prosthBase("pontic"),
    prosth_veneer: () => prosthBase("veneer"),
    perio_pocket: perioPocket,
  };

  return {
    get(key) {
      return MAP[key] ? MAP[key]() : null;
    },
    has(key) {
      return !!(key && MAP[key]);
    },
  };
})();
