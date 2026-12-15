"use strict";

(() => {
  const supported = location.protocol !== "file:" && window.isSecureContext && "serviceWorker" in navigator;
  const standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  const isApple =
    /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const isAndroid = /Android/.test(navigator.userAgent);
  const key = "dolka.installHint";
  let promptEvent;
  let state;
  let checking = false;
  let added = false;
  let dismissed = false;
  try {
    dismissed = localStorage.getItem(key) === (standalone ? "app" : "browser");
  } catch {
    // The diary has a separate storage warning.
  }

  function show(status, message) {
    state = status;
    const failed = status === "error";
    $("installBar").hidden = !supported || (dismissed && !failed);
    $("installBar").dataset.state = status;
    $("installState").dataset.state = status;
    $("guide").hidden = standalone || !supported;
    $("iosHelp").hidden = isAndroid;
    $("androidHelp").hidden = isApple;
    $("installTitle").textContent = standalone ? "Работа без сети" : "Установка «Дольки»";
    $("installLabel").textContent = standalone
      ? "Долька на устройстве"
      : added
        ? "Откройте с главного экрана"
        : "Установить «Дольку»";
    $("offlineStatus").textContent = $("installState").textContent = message;
    $("retryInstall").hidden = !failed || !supported;
    $("promptInstall").hidden = !promptEvent || status !== "ready" || standalone;
  }

  $("hideInstall").onclick = () => {
    dismissed = true;
    $("installBar").hidden = true;
    try {
      localStorage.setItem(key, standalone ? "app" : "browser");
    } catch {}
  };
  $("installInfo").onclick = () => $("installation").showModal();
  $("retryInstall").onclick = check;
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    promptEvent = event;
    $("promptInstall").hidden = state !== "ready" || standalone;
  });
  $("promptInstall").onclick = async () => {
    const event = promptEvent;
    if (!event) return;
    promptEvent = null;
    $("promptInstall").hidden = true;
    try {
      await event.prompt();
      if ((await event.userChoice).outcome === "accepted") $("installation").close();
    } catch {
      // Manual instructions remain visible if the browser declines the prompt.
    }
  };
  window.addEventListener("appinstalled", () => {
    added = true;
    promptEvent = null;
    $("promptInstall").hidden = true;
    $("installLabel").textContent = "Откройте с главного экрана";
  });

  async function workerReady() {
    const service = navigator.serviceWorker;
    if (!service.controller) {
      await service.register("./sw.js", { updateViaCache: "none" });
      await service.ready;
      if (!service.controller) {
        await new Promise((resolve) => service.addEventListener("controllerchange", resolve, { once: true }));
      }
    }
    const channel = new MessageChannel();
    return new Promise((resolve) => {
      channel.port1.onmessage = (event) => {
        channel.port1.close();
        resolve(event.data === true);
      };
      service.controller.postMessage("check-offline", [channel.port2]);
    });
  }

  async function check() {
    if (checking) return;
    checking = true;
    show("checking", "Проверяем файлы для работы без сети…");
    let timeout;
    try {
      const deadline = new Promise((resolve) => {
        timeout = setTimeout(() => resolve(false), 20000);
      });
      if (!(await Promise.race([workerReady(), deadline]))) throw Error("offline");
      show("ready", standalone ? "Можно пользоваться без интернета" : "Файлы для работы без сети сохранены");
    } catch {
      show("error", "Файлы не готовы. Подключитесь к интернету и повторите проверку.");
    } finally {
      clearTimeout(timeout);
      checking = false;
    }
  }

  if (supported) {
    check();
    window.addEventListener("online", () => {
      if (state === "error") check();
    });
    navigator.serviceWorker.addEventListener("controllerchange", check);
  } else {
    show("error", "Для установки откройте ссылку HTTPS в Safari на iPhone или в Chrome на Android.");
  }
})();
