console.log("LivehouseCardUI v1.2")
const LivehouseCardUI = (() => {
  const DEFAULT_BACK_IMAGE = "card-back.jpg";
  const ATTR_LABEL_MAP = {
    Cute: "Cute",
    Cool: "Cool",
    Passionate: "Passion",
    Party: "Party",
    Wild: "Wild"
  };

  const cardRegistry = new Map();
  const faceDownStateByKey = new Map();
  let nextAutoId = 1;

  function escapeHtml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function normalizeAttr(attr) {
    const raw = String(attr || "").trim();
    if (!raw) return "Cute";
    const lower = raw.toLowerCase();
    if (lower === "cute") return "Cute";
    if (lower === "cool") return "Cool";
    if (lower === "passion" || lower === "passionate") return "Passionate";
    if (lower === "party") return "Party";
    if (lower === "wild") return "Wild";
    return raw;
  }
  function getSkillEffectLines(data) {
    if (typeof window.getSkillDescriptions === "function") {
      const desc = window.getSkillDescriptions(data);
      return [
        `競り：${desc.instantText || "なし"}`,
        `推し/ソロ：${desc.idolText || "なし"}`,
        `枠付与：${desc.slotText || "なし"}`
      ];
    }
    if (typeof window.describeSkillEffects === "function") {
      const desc = window.describeSkillEffects(data);
      return [
        `競り：${desc.instantText || "なし"}`,
        `推し/ソロ：${desc.idolText || "なし"}`,
        `枠付与：${desc.slotText || "なし"}`
      ];
    }
    return [
      `競り：${data.instantDesc || "なし"}`,
      `推し/ソロ：${data.idolAttachDesc || "なし"}`,
      `枠付与：${data.slotAttachDesc || "なし"}`
    ];
  }

  function getSkillSummaryText(data) {
    if (typeof window.describeSkillEffects === "function") {
      const desc = window.describeSkillEffects(data);
      const parts = [];
      if (desc.instantText && desc.instantText !== "効果なし") parts.push(`競り:${desc.instantText}`);
      if (desc.idolText && desc.idolText !== "効果なし") parts.push(`推し:${desc.idolText}`);
      if (desc.slotText && desc.slotText !== "効果なし") parts.push(`枠:${desc.slotText}`);
      if (parts.length > 0) return parts.join(" / ");
    }
    return data.effectSummary || data.slotAttachDesc || data.idolAttachDesc || data.instantDesc || "";
  }

  function registerCardDefinition(cardType, data, backImage, stateKey) {
    const regId = `lh_card_${nextAutoId++}`;
    cardRegistry.set(regId, {
      cardType,
      data,
      backImage: backImage || DEFAULT_BACK_IMAGE,
      stateKey: stateKey || null
    });
    return regId;
  }

  function renderBackFace(backImage) {
    const safeSrc = escapeHtml(backImage || DEFAULT_BACK_IMAGE);
    return `
      <div class="lh-card-face lh-card-back">
        <img src="${safeSrc}" alt="Card Back" onerror="this.style.display='none'; this.nextElementSibling.style.display='inline-block';" />
        <span class="lh-card-back-emblem" style="display:none;">LIVEHOUSE</span>
      </div>
    `;
  }

  function renderMediaSection(data, attr) {
    const title = escapeHtml(data.name || "CARD");
    const imgUrl = data.image_url || data.imageUrl || "";
    const fallbackText = escapeHtml((data.name || attr || "?").slice(0, 2));

    if (imgUrl) {
      return `
        <div class="lh-card-media">
          <img src="${escapeHtml(imgUrl)}" alt="${title}" onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';" />
          <div class="lh-card-no-img" style="display:none;">${fallbackText}</div>
        </div>
      `;
    }

    return `
      <div class="lh-card-media">
        <div class="lh-card-no-img">${fallbackText}</div>
      </div>
    `;
  }

  // [NEW] アイドルデータから所属グループ名を解決するヘルパー
  // [MODIFIED] 未定義グローバル参照による例外を防ぐ resolveIdolGroupLabel
  function resolveIdolGroupLabel(idolData) {
    if (!idolData) return "未所属";
    if (typeof idolData.groupName === "string" && idolData.groupName.trim()) {
      return idolData.groupName.trim();
    }
    if (idolData.group && typeof idolData.group.name === "string" && idolData.group.name.trim()) {
      return idolData.group.name.trim();
    }
    const groupId = idolData.groupId;
    if (groupId !== undefined && groupId !== null && groupId !== "") {
      if (typeof getGroup === "function") {
        const found = getGroup(groupId);
        if (found?.name) return found.name;
      }
      const fallbackGroups =
        typeof GROUPS !== "undefined" && Array.isArray(GROUPS) ? GROUPS : [];
      const pool = Array.isArray(state?.groups) ? state.groups : fallbackGroups;
      const matched = pool.find((g) => String(g.id) === String(groupId));
      if (matched?.name) return matched.name;
    }
    return "未所属";
  }


  function renderFrontFace(cardType, data, size) {
    const name = escapeHtml(data.name || "無題カード");
    const attr = cardType === "skill" ? "Skill" : normalizeAttr(data.attr || data.colorCategory || "Cute");
    const attrLabel = cardType === "skill" ? "SKILL" : (ATTR_LABEL_MAP[attr] || attr);

    if (size === "sm") {
      // 小表示：枠色＋右肩バッジ＋カード名＋画像
      return `
        <div class="lh-card-face lh-card-front">
          <div class="lh-card-head">
            <span class="lh-card-title">${name}</span>
            <span class="lh-card-attr-badge">${escapeHtml(attrLabel)}</span>
          </div>
          ${renderMediaSection(data, attr)}
        </div>
      `;
    }

    if (cardType === "group") {
      const cost = escapeHtml(data.cost ?? 0);
      const groupSize = escapeHtml(data.size ?? "-");
      const oshiBonus = escapeHtml(data.oshiBonus ?? 0);

      if (size === "md") {
        return `
          <div class="lh-card-face lh-card-front">
            <div class="lh-card-head">
              <span class="lh-card-title">${name}</span>
              <span class="lh-card-attr-badge">${escapeHtml(attrLabel)}</span>
            </div>
            ${renderMediaSection(data, attr)}
            <div class="lh-card-foot">
              <div class="lh-card-specs">
                <span>C:${cost}</span>
                <span>[${groupSize}]</span>
                <span>推+${oshiBonus}</span>
              </div>
            </div>
          </div>
        `;
      }

      return `
        <div class="lh-card-face lh-card-front">
          <div class="lh-card-head">
            <span class="lh-card-title">${name}</span>
            <span class="lh-card-attr-badge">${escapeHtml(attrLabel)}</span>
          </div>
          ${renderMediaSection(data, attr)}
          <div class="lh-card-foot">
            <div class="lh-card-specs">
              <span>コスト ${cost}</span>
              <span>規模 [${groupSize}]</span>
              <span>基本推し +${oshiBonus}</span>
            </div>
            <div class="lh-card-desc-line">属性：${escapeHtml(attrLabel)}</div>
          </div>
        </div>
      `;
    }

    if (cardType === "idol") {
      const subText = data.colorName || data.colorCategory || "IDOL";
      const groupLabel = resolveIdolGroupLabel(data);
      const colorLabel = data.colorName || data.colorCategory || "未設定";

      if (size === "md") {
        return `
          <div class="lh-card-face lh-card-front">
            <div class="lh-card-head">
              <span class="lh-card-title">${name}</span>
              <span class="lh-card-attr-badge">${escapeHtml(subText)}</span>
            </div>
            ${renderMediaSection(data, attr)}
          </div>
        `;
      }

      return `
        <div class="lh-card-face lh-card-front">
          <div class="lh-card-head">
            <span class="lh-card-title">${name}</span>
            <span class="lh-card-attr-badge">${escapeHtml(subText)}</span>
          </div>
          ${renderMediaSection(data, attr)}
          <div class="lh-card-foot">
            <div class="lh-card-desc-line">[所属]${escapeHtml(groupLabel)}</div>
            <div class="lh-card-desc-line">[担当カラー]${escapeHtml(colorLabel)}</div>
          </div>
        </div>
      `;
    }

    // cardType === "skill"
    const effectLines = getSkillEffectLines(data);
    const flavorText = data.flavorDesc || "";

    if (size === "md") {
      return `
        <div class="lh-card-face lh-card-front">
          <div class="lh-card-head">
            <span class="lh-card-title">${name}</span>
            <span class="lh-card-attr-badge">SKILL</span>
          </div>
          <div class="lh-card-foot" style="flex:1; justify-content:center; gap:2px;">
            ${effectLines.map((line) => `
              <div class="lh-card-desc-line" style="white-space:normal; font-size:8.5px; line-height:1.25;">${escapeHtml(line)}</div>
            `).join("")}
          </div>
        </div>
      `;
    }

    return `
      <div class="lh-card-face lh-card-front">
        <div class="lh-card-head">
          <span class="lh-card-title">${name}</span>
          <span class="lh-card-attr-badge">SKILL</span>
        </div>
        ${renderMediaSection(data, attr)}
        <div class="lh-card-foot" style="gap:3px; padding:6px 8px;">
          ${effectLines.map((line) => `
            <div class="lh-card-desc-line" style="font-size:10px; line-height:1.3;">${escapeHtml(line)}</div>
          `).join("")}
          ${flavorText ? `<div class="lh-card-flavor" style="font-size:9.5px; margin-top:2px;">「${escapeHtml(flavorText)}」</div>` : ""}
        </div>
      </div>
    `;
  }


  /**
    * プログラム側から指定キー（stateKey）の表裏状態を設定し、フリップ演出を再生する
    * @param {string} stateKey
    * @param {boolean} isFaceDown
    * @param {Object} [opts]
    * @param {boolean} [opts.animate=true]
    */
  function setFaceDownByKey(stateKey, isFaceDown, opts = {}) {
    if (!stateKey) return;
    const nextFaceDown = Boolean(isFaceDown);
    const prevFaceDown = faceDownStateByKey.get(stateKey);
    faceDownStateByKey.set(stateKey, nextFaceDown);

    const animate = opts.animate !== false && prevFaceDown !== undefined && prevFaceDown !== nextFaceDown;
    const boxes = document.querySelectorAll(`.lh-card-box[data-state-key="${CSS.escape(stateKey)}"]`);
    boxes.forEach((box) => {
      const inner = box.querySelector(".lh-card-inner");
      if (animate && inner) {
        inner.classList.remove("is-animating");
        void inner.offsetWidth;
        inner.classList.add("is-animating");
      } else if (inner) {
        inner.classList.remove("is-animating");
      }
      box.classList.toggle("is-face-down", nextFaceDown);
    });
  }

  function renderCard(options = {}) {
    const cardType = options.cardType || "group";
    const data = options.data || {};
    const size = ["lg", "md", "sm"].includes(options.size) ? options.size : "md";
    const stateKey = options.stateKey || null;
    const isFaceDown = stateKey && faceDownStateByKey.has(stateKey)
      ? faceDownStateByKey.get(stateKey)
      : Boolean(options.isFaceDown);
    if (stateKey && !faceDownStateByKey.has(stateKey)) {
      faceDownStateByKey.set(stateKey, isFaceDown);
    }

    const attr = cardType === "skill" ? "Skill" : normalizeAttr(data.attr || data.colorCategory || "Cute");
    const regId = registerCardDefinition(cardType, data, options.backImage, stateKey);
    const animateClass = options.animateFlip ? "is-animating" : "";

    const clickAttr = (size === "md" || size === "sm")
      ? `onclick="LivehouseCardUI.openModalByRegId('${regId}')"`
      : "";

    return `
      <div
        class="lh-card-box ${isFaceDown ? "is-face-down" : ""}"
        data-card-type="${escapeHtml(cardType)}"
        data-attr="${escapeHtml(attr)}"
        data-size="${escapeHtml(size)}"
        data-reg-id="${escapeHtml(regId)}"
        ${stateKey ? `data-state-key="${escapeHtml(stateKey)}"` : ""}
        ${clickAttr}
      >
        <div class="lh-card-inner ${animateClass}">
          ${renderBackFace(options.backImage)}
          ${renderFrontFace(cardType, data, size)}
        </div>
      </div>
    `;
  }

  function ensureModalDom() {
    if (typeof document === "undefined") return;
    if (document.getElementById("lhCardModalBackdrop")) return;

    const wrapper = document.createElement("div");
    wrapper.innerHTML = `
      <div id="lhCardModalBackdrop" class="lh-modal-backdrop" onclick="LivehouseCardUI.handleBackdropClick(event)">
        <div class="lh-modal-panel" onclick="event.stopPropagation()">
          <button class="lh-modal-close" type="button" onclick="LivehouseCardUI.closeModal()">✕ 閉じる</button>
          <div id="lhCardModalContent"></div>
        </div>
      </div>
    `;

    if (document.body && wrapper.firstElementChild) {
      document.body.appendChild(wrapper.firstElementChild);
    }
  }


  function openModalByRegId(regId) {
    ensureModalDom();
    const entry = cardRegistry.get(regId);
    if (!entry) return;
    const backdrop = document.getElementById("lhCardModalBackdrop");
    const content = document.getElementById("lhCardModalContent");
    if (!backdrop || !content) return;

    content.innerHTML = renderCard({
      cardType: entry.cardType,
      data: entry.data,
      size: "lg",
      isFaceDown: false,
      backImage: entry.backImage
    });
    backdrop.classList.add("is-open");
  }


  function closeModal() {
    const backdrop = document.getElementById("lhCardModalBackdrop");
    if (backdrop) backdrop.classList.remove("is-open");
  }

  function handleBackdropClick(event) {
    if (event.target && event.target.id === "lhCardModalBackdrop") {
      closeModal();
    }
  }

  if (typeof document !== "undefined") {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", ensureModalDom, { once: true });
    } else {
      ensureModalDom();
    }
  }


  return {
    renderCard,
    setFaceDownByKey,
    openModalByRegId,
    closeModal,
    handleBackdropClick
  };
})();

// =========================================================================
// 単体テスト用デモ（Cute:ピンク / Cool:青 / Passionate:オレンジ / Party:黄色）
// =========================================================================
const DEMO_GROUPS = [
  { id: "g1", name: "ぱすてる☆めもりー", attr: "Cute", cost: 2, size: "小", oshiBonus: 2 },
  { id: "g2", name: "ノクターン・コード", attr: "Cool", cost: 3, size: "中", oshiBonus: 2 },
  { id: "g3", name: "バーニング・サイレン", attr: "Passionate", cost: 3, size: "中", oshiBonus: 2 },
  { id: "g4", name: "ハイパー☆ぶちあげ団", attr: "Party", cost: 2, size: "小", oshiBonus: 2 }
];

const DEMO_IDOL = { id: "i1", name: "星野 みに", colorName: "ベビーピンク" };
const DEMO_SKILL = {
  id: "s1",
  name: "コール＆レスポンス",
  flavorDesc: "会場の熱量を一気に引き上げる定番の煽り構成。",
  slotAttachDesc: "枠ダイス出目 +1"
};

function renderDemo() {
  const container = document.getElementById("demoContainer");
  if (!container) return;

  container.innerHTML = `
    <h3 style="margin: 10px 0 8px;">4属性（中表示）— 枠色と右肩バッジの確認</h3>
    <div class="demo-row">
      ${DEMO_GROUPS.map((g, idx) => LivehouseCardUI.renderCard({
        cardType: "group",
        data: g,
        size: "md",
        stateKey: `demo_grp_${idx}`,
        isFaceDown: false
      })).join("")}
    </div>

    <h3 style="margin: 10px 0 8px;">4属性（小表示）— 枠色＋右肩バッジ＋名前＋画像</h3>
    <div class="demo-row">
      ${DEMO_GROUPS.map((g, idx) => LivehouseCardUI.renderCard({
        cardType: "group",
        data: g,
        size: "sm",
        stateKey: `demo_grp_sm_${idx}`,
        isFaceDown: false
      })).join("")}
    </div>

    <h3 style="margin: 10px 0 8px;">大表示（lg）・アイドル・スキル</h3>
    <div class="demo-row">
      ${LivehouseCardUI.renderCard({ cardType: "group", data: DEMO_GROUPS[2], size: "lg", stateKey: "demo_lg_pass", isFaceDown: false })}
      ${LivehouseCardUI.renderCard({ cardType: "idol", data: DEMO_IDOL, size: "md", stateKey: "demo_idol", isFaceDown: false })}
      ${LivehouseCardUI.renderCard({ cardType: "skill", data: DEMO_SKILL, size: "md", stateKey: "demo_skill", isFaceDown: false })}
    </div>
  `;
}

function demoFlipAll(faceDown) {
  DEMO_GROUPS.forEach((_, idx) => {
    LivehouseCardUI.setFaceDownByKey(`demo_grp_${idx}`, faceDown, { animate: true });
    LivehouseCardUI.setFaceDownByKey(`demo_grp_sm_${idx}`, faceDown, { animate: true });
  });
  LivehouseCardUI.setFaceDownByKey("demo_lg_pass", faceDown, { animate: true });
  LivehouseCardUI.setFaceDownByKey("demo_idol", faceDown, { animate: true });
  LivehouseCardUI.setFaceDownByKey("demo_skill", faceDown, { animate: true });
}

