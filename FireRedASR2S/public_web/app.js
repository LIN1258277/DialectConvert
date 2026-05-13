const els = {
  form: document.getElementById("pipeline-form"),
  serviceStatus: document.getElementById("service-status"),
  inputAudio: document.getElementById("input-audio"),
  speakerRefAudio: document.getElementById("speaker-ref-audio"),
  inputText: document.getElementById("input-text"),
  targetDialect: document.getElementById("target-dialect"),
  voice: document.getElementById("voice"),
  submitBtn: document.getElementById("submit-btn"),
  statusText: document.getElementById("status-text"),
  recommendedOutput: document.getElementById("recommended-output"),
  totalLatency: document.getElementById("total-latency"),
  traceId: document.getElementById("trace-id"),
  errorText: document.getElementById("error-text"),
  clonedAudio: document.getElementById("cloned-audio"),
  clonedDownload: document.getElementById("cloned-download"),
  clonedNote: document.getElementById("cloned-note"),
  goldAudio: document.getElementById("gold-audio"),
  goldDownload: document.getElementById("gold-download"),
  goldNote: document.getElementById("gold-note"),
  asrText: document.getElementById("asr-text"),
  reviewedText: document.getElementById("reviewed-text"),
  semanticText: document.getElementById("semantic-text"),
  pronunciationText: document.getElementById("pronunciation-text"),
  prosodyText: document.getElementById("prosody-text"),
  culturalCards: document.getElementById("cultural-cards"),
  finalHitCount: document.getElementById("final-hit-count"),
  pronHitCount: document.getElementById("pron-hit-count"),
  prosodyHitCount: document.getElementById("prosody-hit-count"),
  ragHitRate: document.getElementById("rag-hit-rate"),
  ragLatency: document.getElementById("rag-latency"),
  ragSimilarity: document.getElementById("rag-similarity"),
};

const API_BASE = (() => {
  if (window.__APP_API_BASE__) {
    return String(window.__APP_API_BASE__).replace(/\/$/, "");
  }
  if (window.location.protocol === "file:") {
    return "http://127.0.0.1:8002";
  }
  if (
    ["127.0.0.1", "localhost"].includes(window.location.hostname) &&
    window.location.port &&
    window.location.port !== "8002"
  ) {
    return "http://127.0.0.1:8002";
  }
  if (window.location.port && window.location.port !== "8002") {
    return `${window.location.protocol}//${window.location.hostname}:8002`;
  }
  return "";
})();

function setStatus(message, state) {
  els.statusText.textContent = message;
  els.statusText.className = `status ${state}`;
}

function routeLabel(value) {
  const labels = {
    cloned_dialect: "CosyVoice 声音复刻方言音频",
    gold_teacher: "基础参考音频",
    voice_matched: "Voice Matched",
    baseline: "基础参考音频",
    clone: "CosyVoice 声音复刻方言音频",
    legacy_text_clone: "CosyVoice 声音复刻方言音频",
  };
  return labels[value] || value || "基础参考音频";
}

function setAudioCard(audioEl, linkEl, noteEl, route, emptyMessage) {
  const audioUrl = route?.audio_url || "";
  if (audioUrl) {
    audioEl.src = audioUrl;
    linkEl.href = audioUrl;
    linkEl.classList.remove("hidden");
    noteEl.textContent = route?.route_reason || "已生成。";
    return;
  }
  audioEl.removeAttribute("src");
  audioEl.load();
  linkEl.removeAttribute("href");
  linkEl.classList.add("hidden");
  noteEl.textContent = route?.error || route?.fallback_reason || emptyMessage;
}

function readJsonError(payload) {
  if (!payload) return "请求失败";
  if (typeof payload.detail === "string") return payload.detail;
  if (Array.isArray(payload.detail)) {
    return payload.detail.map((item) => item.msg || JSON.stringify(item)).join("；");
  }
  return "请求失败";
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

/* ========================================================================
   方言百科 · 文化卡片渲染
   ======================================================================== */

function renderCulturalCards(cards) {
  if (!Array.isArray(cards) || cards.length === 0) {
    return '<span class="empty-state">暂无百科数据</span>';
  }
  return cards
    .map((card) => {
      const title = card.term || card.id || "方言词";
      const note = card.cultural_note || card.meaning || "";
      const meaning = card.meaning || "暂无词义";
      const example = card.usage_example || "暂无例句";
      const register = card.register || "口语";
      const source = card.source_label || "资料整理";
      return `
        <button class="culture-chip" type="button" aria-label="${escapeHtml(title)}">
          ${escapeHtml(title)}
          <span class="culture-popover" role="tooltip">
            <strong>${escapeHtml(title)}</strong>
            <em>${escapeHtml(register)}</em>
            <span>词义：${escapeHtml(meaning)}</span>
            <span>文化说明：${escapeHtml(note || "暂无说明")}</span>
            <span>例句：${escapeHtml(example)}</span>
            <small>${escapeHtml(source)}</small>
          </span>
        </button>
      `;
    })
    .join("");
}

/* ========================================================================
   方言百科 · 移动端点击展开
   - 桌面端 hover 显示 popover（纯 CSS）
   - 手机端点击切换 .open 类
   - 点击 chip 外部自动收起
   ======================================================================== */

function attachCultureClick() {
  // 移除旧的监听器再挂载，避免重复
  const list = els.culturalCards;
  if (!list) return;
  // 使用事件委托：只在容器上挂一个监听
  // 通过标记防止重复绑定
  if (list.dataset.cultureBound === "true") return;
  list.dataset.cultureBound = "true";

  list.addEventListener("click", function onClickChip(e) {
    const chip = e.target.closest(".culture-chip");
    if (!chip) return;
    const isTouch = "ontouchstart" in window || navigator.maxTouchPoints > 0;
    if (isTouch) {
      e.preventDefault();
      const wasOpen = chip.classList.contains("open");
      // 收起其他所有 chip
      list.querySelectorAll(".culture-chip.open").forEach(function (el) {
        el.classList.remove("open");
      });
      if (!wasOpen) chip.classList.add("open");
    }
  });
}

// 点击页面任意位置关闭所有百科 popover
document.addEventListener("click", function closeAllPopovers(e) {
  if (!e.target.closest(".culture-card-list")) {
    document.querySelectorAll(".culture-chip.open").forEach(function (el) {
      el.classList.remove("open");
    });
  }
});

/* ========================================================================
   RAG 指标 · 数值工具函数
   ======================================================================== */

function hitCount(items) {
  if (!Array.isArray(items)) return 0;
  return items.reduce(function (total, item) {
    return total + Math.max(1, Number(item?.count || 0) || 0);
  }, 0);
}

function pickFirstNumber() {
  for (var i = 0; i < arguments.length; i++) {
    var value = arguments[i];
    if (value === null || value === undefined || value === "") continue;
    var numeric = Number(value);
    if (Number.isFinite(numeric)) return numeric;
  }
  return null;
}

function formatPercent(value) {
  if (!Number.isFinite(value)) return "-";
  var normalized = value <= 1 ? value * 100 : value;
  return normalized.toFixed(normalized >= 10 ? 1 : 2) + "%";
}

function formatMs(value) {
  if (!Number.isFinite(value)) return "-";
  return Math.round(value) + " ms";
}

/* ========================================================================
   RAG 看板 · 指标更新
   ======================================================================== */

function updateStats(rewrite) {
  var data = rewrite || {};

  // 1. 最终命中次数 = cultural_cards 数量（百科卡片数）
  var cards = data.cultural_cards;
  els.finalHitCount.textContent = Array.isArray(cards) ? String(cards.length) : "0";

  // 2. 发音规则命中
  els.pronHitCount.textContent = String(hitCount(data.pronunciation_rule_hits));

  // 3. 韵律规则命中
  els.prosodyHitCount.textContent = String(hitCount(data.prosody_rule_hits));

  // 4. RAG 命中率
  var rate = pickFirstNumber(data.rag_hit_rate);
  if (rate !== null) {
    els.ragHitRate.textContent = formatPercent(rate);
  } else {
    els.ragHitRate.textContent = "未启用";
  }

  // 5. RAG 耗时
  var latency = pickFirstNumber(data.rag_latency_ms);
  els.ragLatency.textContent = formatMs(latency);

  // 6. 语义相似度
  var similarity = pickFirstNumber(data.rag_top_score);
  if (similarity === null) {
    // fallback: 从 rag_hits 数组提取最大分数
    var hits = [];
    for (var k = 0; k < ["rag_hits", "pronunciation_rag_hits"].length; k++) {
      var key = ["rag_hits", "pronunciation_rag_hits"][k];
      if (Array.isArray(data[key])) hits.push.apply(hits, data[key]);
    }
    if (hits.length > 0) {
      var scores = hits
        .map(function (h) { return pickFirstNumber(h.semantic_similarity, h.similarity, h.score); })
        .filter(function (v) { return v !== null; });
      if (scores.length > 0) similarity = Math.max.apply(Math, scores);
    }
  }
  els.ragSimilarity.textContent = similarity === null ? "-" : formatPercent(similarity);
}

/* ========================================================================
   输出重置
   ======================================================================== */

function resetOutputs() {
  els.recommendedOutput.textContent = "生成中";
  els.totalLatency.textContent = "-";
  els.traceId.textContent = "-";
  els.errorText.textContent = "无错误";
  els.culturalCards.innerHTML = '<span class="empty-state">暂无百科数据</span>';
  updateStats({});
}

/* ========================================================================
   服务健康检查
   ======================================================================== */

async function checkHealth() {
  try {
    var resp = await fetch(API_BASE + "/healthz", { method: "GET" });
    if (!resp.ok) throw new Error("healthz failed");
    var payload = await resp.json();
    els.serviceStatus.textContent = "服务在线 · " + (payload.default_voice || "Kiki");
    els.serviceStatus.className = "status-pill ok";
  } catch (_) {
    els.serviceStatus.textContent = "服务未连接";
    els.serviceStatus.className = "status-pill bad";
  }
}

/* ========================================================================
   主提交流程
   ======================================================================== */

async function submitPipeline(event) {
  event.preventDefault();
  var mainAudio = els.inputAudio.files ? els.inputAudio.files[0] : null;
  var speakerRefAudio = els.speakerRefAudio.files ? els.speakerRefAudio.files[0] : null;
  var inputText = els.inputText.value.trim();
  if (!mainAudio && !inputText) {
    setStatus("请上传主音频或输入文本。", "error");
    return;
  }

  var dialectParts = els.targetDialect.value.split(":");
  var targetDialect = dialectParts[0];
  var dialectStyle = dialectParts[1] || "general";

  var form = new FormData();
  if (mainAudio) form.append("file", mainAudio);
  if (speakerRefAudio) form.append("speaker_ref_audio", speakerRefAudio);
  if (inputText) form.append("text", inputText);
  form.append("enable_punc", "true");
  form.append("enable_rewrite", "true");
  form.append("enable_tts", "true");
  form.append("segment_max_len", "28");
  form.append("voice", els.voice.value);
  form.append("target_dialect", targetDialect);
  form.append("dialect_style", dialectStyle);
  form.append("voice_clone_enabled", speakerRefAudio ? "true" : "false");
  form.append("voice_clone_provider", speakerRefAudio ? "cosyvoice" : "none");

  els.submitBtn.disabled = true;
  resetOutputs();
  setStatus(
    speakerRefAudio
      ? "正在用 CosyVoice 生成复刻方言语音..."
      : "正在生成基础参考音频...",
    "loading"
  );

  try {
    var resp = await fetch(API_BASE + "/api/v1/dialect/pipeline", {
      method: "POST",
      body: form,
    });
    var payload = await resp.json();
    if (!resp.ok) throw new Error(readJsonError(payload));

    var tts = payload.tts || {};
    var goldTeacher = tts.gold_teacher || {};
    var clonedDialect = tts.cloned_dialect || tts.legacy_text_clone || {};
    var asr = payload.asr || {};
    var review = payload.review || {};
    var rewrite = payload.rewrite || {};

    els.recommendedOutput.textContent = routeLabel(tts.recommended_main_output);
    els.totalLatency.textContent = Math.round(payload.total_latency_ms || 0) + " ms";
    els.traceId.textContent = payload.trace_id || "-";

    var cloneError = clonedDialect.error || "";
    var cloneFallback = clonedDialect.fallback_reason || "";
    els.errorText.textContent =
      cloneError ||
      goldTeacher.error ||
      (speakerRefAudio && cloneFallback ? cloneFallback : "无错误");

    els.asrText.textContent =
      asr.punc_text || asr.text || (mainAudio ? "-" : "文本输入，无 ASR");
    els.reviewedText.textContent = review.asr_reviewed_text || "-";
    els.semanticText.textContent =
      rewrite.semantic_text || rewrite.dialect_text || "-";
    els.pronunciationText.textContent = rewrite.pronunciation_text || "-";
    els.prosodyText.textContent = rewrite.prosody_text || "-";

    // 更新 RAG 看板
    updateStats(rewrite);

    // 更新方言百科卡片
    els.culturalCards.innerHTML = renderCulturalCards(rewrite.cultural_cards);

    setAudioCard(
      els.clonedAudio,
      els.clonedDownload,
      els.clonedNote,
      clonedDialect,
      speakerRefAudio
        ? "CosyVoice 声音复刻方言音频暂未生成。"
        : "未上传音色参考音频，未执行声音复刻。"
    );
    setAudioCard(
      els.goldAudio,
      els.goldDownload,
      els.goldNote,
      goldTeacher,
      "基础参考音频暂未生成。"
    );
    setStatus("处理完成。", "success");
  } catch (error) {
    var message = error instanceof Error ? error.message : "请求失败";
    els.errorText.textContent = message;
    setStatus(message, "error");
  } finally {
    els.submitBtn.disabled = false;
  }
}

/* ========================================================================
   录音功能（移动端 / 桌面端）
   ======================================================================== */

(function initRecording() {
  var recordBtn = document.getElementById("record-btn");
  var recordBtnText = document.getElementById("record-btn-text");
  if (!recordBtn) return;

  var mediaRecorder = null;
  var audioChunks = [];
  var isRecording = false;

  recordBtn.addEventListener("click", async function () {
    if (isRecording) {
      if (mediaRecorder && mediaRecorder.state !== "inactive") {
        mediaRecorder.stop();
      }
      return;
    }

    try {
      var stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      isRecording = true;
      recordBtn.classList.add("recording");
      if (recordBtnText) recordBtnText.textContent = "停止";
      audioChunks = [];

      var mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : "audio/webm";
      mediaRecorder = new MediaRecorder(stream, { mimeType: mimeType });

      mediaRecorder.ondataavailable = function (e) {
        if (e.data.size > 0) audioChunks.push(e.data);
      };

      mediaRecorder.onstop = function () {
        stream.getTracks().forEach(function (t) {
          t.stop();
        });
        isRecording = false;
        recordBtn.classList.remove("recording");
        if (recordBtnText) recordBtnText.textContent = "录制";

        if (audioChunks.length === 0) return;
        var blob = new Blob(audioChunks, { type: "audio/webm" });
        var file = new File([blob], "recording.webm", { type: "audio/webm" });
        var dt = new DataTransfer();
        dt.items.add(file);
        els.inputAudio.files = dt.files;
        setStatus("已录制音频，可提交转换。", "success");
      };

      mediaRecorder.start();
      setStatus("录音中...", "loading");
    } catch (err) {
      isRecording = false;
      recordBtn.classList.remove("recording");
      if (recordBtnText) recordBtnText.textContent = "录制";
      setStatus("无法访问麦克风，请检查权限。", "error");
    }
  });
})();

/* ========================================================================
   启动
   ======================================================================== */

els.form.addEventListener("submit", submitPipeline);
checkHealth();
