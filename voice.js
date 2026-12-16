"use strict";

const Voice = (() => {
  const dialog = $("dictation");
  const action = $("voiceAction");
  const installed = "dolka.voice.ru-0.22.0.0.8";
  let model, loading, idle, session, lastAdded;
  let voiceDay, meal;
  let playback = null;
  function stopReply() {
    if (!playback) return;
    const { context, button } = playback;
    playback = null;
    context.close().catch(() => {});
    button.textContent = "Повторить итог";
  }
  async function playReply(context = null, summary = null) {
    stopReply();
    if (!summary) $("replyError").hidden = true;
    const button = summary ? action : $("playReply");
    try {
      context ??= new AudioContext();
      playback = { context, button };
      button.textContent = "Остановить звук";
      const lines = summary
        ? CalorieReply.sentences(null, summary)
        : CalorieReply.sentences(total(lastAdded), balance(entriesFor(selected), data.limit));
      await context.resume();
      if (context !== playback?.context) return;
      const buffer = await CalorieReply.assemble(context, lines);
      if (context !== playback?.context) return;
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.connect(context.destination);
      source.onended = () => {
        if (context === playback?.context) stopReply();
      };
      source.start();
    } catch {
      if (context && playback?.context !== context) return;
      stopReply();
      if (summary) $("voiceStatus").textContent = "Не удалось озвучить итог. Попробуйте ещё раз.";
      else $("replyError").hidden = false;
    }
  }
  function announce(added, context) {
    lastAdded = added;
    $("voiceSaved").textContent =
      "Добавлено · " +
      format(total(added)) +
      " ккал. " +
      added.map((item) => item.name + " " + format(item.grams) + " г").join(", ");
    $("voiceReceipt").hidden = false;
    playReply(context);
  }
  $("playReply").onclick = () => (playback ? stopReply() : playReply());
  document.addEventListener(
    "click",
    (event) => {
      const button = event.target.closest("button");
      if (button && button !== playback?.button) stopReply();
    },
    true,
  );
  const packageMessage =
    "Один раз скачайте пакет через интернет. Затем речь распознаётся на телефоне без сети. Аудио не сохраняется и не отправляется.";
  function show(state, message, label, callback) {
    const answering = state === "answer";
    dialog.dataset.state = state;
    $("voiceTitle").textContent = answering ? "Итог за сегодня" : "Голосовой ввод";
    $("voiceExample").hidden = answering;
    $("voiceTotals").hidden = !answering;
    $("voiceType").hidden = answering;
    $("voiceAgain").hidden = !answering;
    $("voiceStatus").textContent = message;
    action.hidden = !label;
    action.disabled = !callback;
    action.textContent = label || "";
    action.onclick = callback || null;
  }
  function answerToday(context = null) {
    // Читаем актуальный дневник на момент вопроса, независимо от дня на экране.
    let diary;
    try {
      diary = Diary.read(localStorage.getItem(KEY));
    } catch {
      context?.close().catch(() => {});
      show("error", "Не удалось прочитать дневник. Проверьте доступ к хранилищу.", "Повторить", () =>
        answerToday(),
      );
      return;
    }
    const day = dayKey();
    const items = diary.entries.filter((item) => item.day === day);
    const summary = balance(items, diary.limit);
    const { eaten, rest, over } = summary;
    $("voiceText").hidden = true;
    $("voiceTotals").classList.toggle("over", over);
    $("voiceEaten").textContent = format(eaten) + " ккал";
    $("voiceBalanceLabel").textContent = over ? "Сверх нормы" : rest ? "Осталось" : "Норма достигнута";
    $("voiceBalance").textContent = format(Math.abs(rest)) + " ккал";
    const note = items.length ? "" : "Сегодня записей пока нет. ";
    show("answer", note + "Дневная норма — " + format(diary.limit) + " ккал.", "Повторить итог", () =>
      playback ? stopReply() : answerToday(),
    );
    playReply(context, summary);
  }
  function ready() {
    show(
      "ready",
      "Пакет готов. Спросите об итоге за сегодня или продиктуйте еду. Блюда добавятся после паузы.",
      "Начать диктовку",
      start,
    );
  }
  async function loadEngine() {
    if (window.Vosk) return;
    if (!navigator.serviceWorker.controller) throw Error("offline-cache");
    const script = document.createElement("script");
    script.src = "vosk-0.0.8.js";
    script.integrity = "sha256-EVMMgyccV7aKjidNRuCFyMn30POQfB0wRgTadzvi7oY=";
    await new Promise((resolve, reject) => {
      script.onload = resolve;
      script.onerror = reject;
      document.head.append(script);
    });
  }
  function releaseLater() {
    clearTimeout(idle);
    idle = setTimeout(() => {
      if (!session && model) {
        model.terminate();
        model = null;
      }
    }, 60000);
  }
  async function prepare() {
    clearTimeout(idle);
    if (model) return model;
    if (!loading)
      loading = (async () => {
        await loadEngine();
        const engine = new Vosk.Model(new URL("ru-0.22.tar.gz", location.href).href, -1);
        try {
          await new Promise((resolve, reject) => {
            const timer = setTimeout(reject, 180000);
            const complete = (ok) => {
              clearTimeout(timer);
              if (ok) resolve();
              else reject(Error("model"));
            };
            engine.on("load", (e) => complete(e.result));
            engine.on("error", () => complete(false));
            engine.worker.onerror = () => complete(false);
          });
          model = engine;
          try {
            localStorage.setItem(installed, "1");
          } catch {}
          releaseLater();
          return model;
        } catch (error) {
          engine.worker.terminate();
          throw error;
        }
      })().finally(() => {
        loading = null;
      });
    return loading;
  }
  function packageError() {
    show(
      "error",
      "Не удалось открыть голосовой пакет. Проверьте интернет и свободное место, затем перезапустите приложение. Записи в дневнике сохранены.",
      "Повторить загрузку",
      download,
    );
  }
  async function download() {
    show(
      "download",
      "Загружаем русский голосовой пакет. Оставьте приложение открытым до окончания загрузки.",
      "Подготовка…",
    );
    try {
      await prepare();
      if (dialog.open && !session) ready();
    } catch {
      if (dialog.open && !session) packageError();
    }
  }
  function vocabulary() {
    const phrases = [
      "[unk]",
      ...CalorieReply.questions,
      "вчера",
      "позавчера",
      "завтра",
      "в",
      "и",
      "я съел",
      "я съела",
      "я выпил",
      "я выпила",
      "не",
      "отмена",
      "без",
      "еще",
      "одна тарелка",
      "две тарелки",
      "два половника",
      "одна кружка",
      "две кружки",
      "тарелки борща",
      "тарелки гречки",
      "тарелки супа",
      "половника супа",
      "кружки чая",
      "два яблока",
      "два яйца",
      "тарелка тарелку тарелки тарелок",
      "кружка кружку кружки кружек",
      "половник половника половников",
      "черпак черпака черпаков",
      "стакан стакана стаканов",
      "грамм грамма граммов",
      "штука штуки штук",
      "ложка ложки ложек",
      "столовая столовые столовых столовой",
      "чайная чайные чайных чайной",
      "маленькая маленькие маленькой маленький маленьких маленького",
      "средняя средние средней средний средних среднего",
      "большая большие большой больших большого",
      "пол половина половину четверть три четверти полтора полторы",
      "с половиной",
      "с четвертью",
      "с тремя четвертями",
      "суп",
      "супа",
      ...Measures.numberWords,
    ];
    for (const item of catalogue.items) {
      for (const label of item.labels) if (/^[а-я ]+$/.test(label)) phrases.push(label);
    }
    return JSON.stringify([...new Set(phrases)]);
  }
  function stopMic(s) {
    clearTimeout(s.maxTime);
    clearTimeout(s.silence);
    if (s.node) {
      s.node.port.onmessage = null;
      s.node.disconnect();
      s.node = null;
    }
    s.stream?.getTracks().forEach((t) => t.stop());
    s.stream = null;
  }
  function cancel() {
    if (!session) return;
    const s = session;
    session = null;
    stopMic(s);
    s.context?.close().catch(() => {});
    clearTimeout(s.watchdog);
    s.recognizer?.remove();
    releaseLater();
  }
  function fail(s, message) {
    if (session !== s) return;
    cancel();
    show("error", message, "Попробовать снова", start);
  }
  function undo() {
    if (!lastAdded) return;
    if (
      save((current) => {
        if (
          !lastAdded.every((item) =>
            current.entries.some((e) => e.id === item.id && JSON.stringify(e) === JSON.stringify(item)),
          )
        )
          return showError($("storageError"), "Записи уже изменились. Проверьте их в дневнике.");
        return {
          ...current,
          entries: current.entries.filter((e) => !lastAdded.some((item) => item.id === e.id)),
        };
      }, $("storageError"))
    ) {
      lastAdded = null;
      $("voiceReceipt").hidden = true;
      render();
    }
  }
  function complete(s) {
    const transcript = s.parts.join(" ").trim();
    const question = CalorieReply.questionKind(transcript);
    if (question === "today") {
      const context = s.context;
      s.context = null;
      cancel();
      answerToday(context);
      return;
    }
    if (question === "clarify")
      return fail(
        s,
        "Спросите об итоге за сегодня или назовите еду отдельной фразой. В дневник ничего не добавлено.",
      );
    const text = transcript.replace(/^(?:я )?(?:съела?|выпила?) /, "").trim();
    if (!text || !text.replaceAll("[unk]", "").trim())
      return fail(s, "Не расслышали. Повторите вопрос или назовите количество и блюдо.");
    if (text.length > 200) return fail(s, "Слишком длинная фраза. Продиктуйте блюда по отдельности.");
    dialog.close();
    openFood(meal);
    formDay = voiceDay;
    $("forDay").textContent = dateLabel(formDay);
    $("name").value = text;
    suggest();
    let items;
    try {
      if (!s.review && !text.includes("[unk]") && (batch.length || phrase)) items = currentPortions();
    } catch {
      // Если не разобрана хотя бы одна позиция, оставляем всю фразу в форме.
    }
    if (!items) {
      cancel();
      $("voiceReview").hidden = false;
      return;
    }
    const added = commitEntry(items);
    if (added) {
      // Сохраняем разблокированный нажатием аудиоконтекст. Микрофон уже выключен.
      const context = s.context;
      s.context = null;
      announce(added, context);
    } else $("voiceReview").hidden = false;
    cancel();
  }
  function finish(s, review = false) {
    if (session !== s || s.done || !s.recognizer) return;
    s.done = true;
    s.review ||= review;
    stopMic(s);
    show("processing", "Распознаём фразу…");
    s.watchdog = setTimeout(() => fail(s, "Не удалось распознать фразу. Попробуйте ещё раз."), 20000);
    // На каждый пакет звука приходит один ответ. Дожидаемся и последнего фрагмента.
    s.pending++;
    s.recognizer.retrieveFinalResult();
  }
  function onResult(s, result, final) {
    if (session !== s) return;
    if (final && result.text) {
      s.parts.push(result.text);
      if (!result.result?.length || result.result.some((w) => w.word !== "и" && !(w.conf >= 0.7)))
        s.review = true;
    }
    const text = [...s.parts, result.partial].filter(Boolean).join(" ");
    $("voiceText").hidden = !text;
    $("voiceText").textContent = text;
    if (--s.pending === 0 && s.done) complete(s);
  }
  function audio(s, values) {
    if (session !== s || s.done) return;
    let sum = 0;
    for (const sample of values) sum += sample * sample;
    if (Math.sqrt(sum / values.length) > 0.012) {
      clearTimeout(s.silence);
      s.silence = setTimeout(() => finish(s), 1800);
    }
    s.pending++;
    s.recognizer.acceptWaveformFloat(values, s.context.sampleRate);
  }
  async function start() {
    if (session) return;
    const s = (session = { parts: [], pending: 0 });
    $("voiceText").hidden = true;
    show("starting", "Готовим микрофон. Разрешите доступ, если телефон попросит.", "Подготовка…");
    try {
      s.context = new AudioContext();
      await s.context.resume();
      if (session !== s) return;
      const engine = await prepare();
      if (session !== s) return;
      await s.context.audioWorklet.addModule("mic.js");
      if (session !== s) return;
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1 }, video: false });
      if (session !== s) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      s.stream = stream;
      for (const track of stream.getAudioTracks()) {
        track.onended = () => fail(s, "Связь с микрофоном прервалась. Повторите фразу.");
      }
      s.recognizer = new engine.KaldiRecognizer(s.context.sampleRate, vocabulary());
      s.recognizer.setWords(true);
      s.recognizer.on("result", (e) => onResult(s, e.result, true));
      s.recognizer.on("partialresult", (e) => onResult(s, e.result, false));
      s.recognizer.on("error", () => fail(s, "Не удалось распознать фразу."));
      s.node = new AudioWorkletNode(s.context, "diary-mic");
      s.node.port.onmessage = (e) => audio(s, e.data);
      s.context.createMediaStreamSource(stream).connect(s.node).connect(s.context.destination);
      s.maxTime = setTimeout(() => finish(s, true), 18000);
      show("listening", "Слушаю. Спросите об итоге за сегодня или назовите еду и количество.", "Готово", () =>
        finish(s),
      );
    } catch (error) {
      if (session !== s) return;
      if (!model) {
        cancel();
        packageError();
        return;
      }
      fail(
        s,
        error.name === "NotAllowedError"
          ? "Нет доступа к микрофону. Разрешите его в настройках устройства или браузера."
          : "Не удалось включить микрофон. Проверьте, свободен ли он.",
      );
    }
  }
  $("speak").onclick = () => {
    voiceDay = selected;
    meal = autoMeal();
    $("voiceDay").textContent = "Для записи · " + dateLabel(voiceDay) + " · " + MEALS[meal];
    $("voiceText").hidden = true;
    dialog.showModal();
    if (
      !window.isSecureContext ||
      location.protocol === "file:" ||
      !navigator.mediaDevices?.getUserMedia ||
      !window.AudioWorkletNode ||
      !window.AudioContext ||
      !window.WebAssembly ||
      !navigator.serviceWorker
    ) {
      show(
        "unsupported",
        "Для диктовки откройте установленную «Дольку» или её HTTPS-ссылку в современном браузере.",
      );
      return;
    }
    let saved = false;
    try {
      saved = localStorage.getItem(installed) === "1";
    } catch {}
    if (model || saved) start();
    else if (loading) download();
    else show("setup", packageMessage, "Скачать пакет · 52 МБ", download);
  };
  $("undoVoice").onclick = undo;
  $("voiceAgain").onclick = start;
  $("voiceType").onclick = () => {
    cancel();
    dialog.close();
    openFood(meal);
  };
  dialog.addEventListener("close", () => {
    if (!dialog.open) cancel();
  });
  dialog.addEventListener("cancel", () => {
    stopReply();
    cancel();
  });
  dialog.querySelector(".close").onclick = () => {
    cancel();
    dialog.close();
  };
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stopReply();
    if (document.hidden && session) {
      cancel();
      dialog.close();
    }
  });
  window.addEventListener("pagehide", cancel);
  window.addEventListener("pagehide", stopReply);
  window.addEventListener("storage", (event) => {
    if (!event.key || event.key === KEY) {
      stopReply();
      $("voiceReceipt").hidden = true;
    }
  });
  return { announce };
})();
