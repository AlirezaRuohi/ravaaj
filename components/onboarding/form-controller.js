import { normalizeFieldName } from "@/lib/onboarding/answers";
import { SUPPLEMENTARY_PROFILE_API } from "@/lib/onboarding/navigation";

export function mountOnboarding(form, initial, destination) {
  const views = [...form.querySelectorAll("[data-view]")];
  const navigation = [...form.querySelectorAll("[data-step]")];
  const actions = form.querySelector("#form-actions");
  const progress = form.querySelector(".stepper");
  const next = form.querySelector("#next");
  const previous = form.querySelector("#previous");
  const roleList = form.querySelector("#roles");
  const roles = [...roleList.querySelectorAll("input")];
  const roleHint = form.querySelector("#roles-hint");
  const roleToggle = form.querySelector("#role-toggle");
  const roleExtra = form.querySelector("#role-extra");
  const roleExtraLabel = form.querySelector("#role-extra-label");
  const completeRoleLabel = roleExtraLabel.textContent;
  const roleDialog = form.querySelector("#role-dialog");
  const roleDialogLabel = form.querySelector("#role-dialog-label");
  const details = [...form.querySelectorAll("[data-roles]")];
  const filter = form.querySelector("#field-filter");
  const fieldList = form.querySelector("#fields");
  const addField = form.querySelector("#add-field");
  const addFieldLabel = form.querySelector("#add-field-label");
  const fieldStatus = form.querySelector("#field-status");
  const sourceExtra = form.querySelector("#source-extra");
  const sourceExtraInput = sourceExtra.querySelector("input");
  const sourceExtraLabel = form.querySelector("#source-extra-label");

  const finished = new Set();
  const sourceAnswers = new Map();
  let step = 0;
  let activeSource = "";
  let showAllRoles = false;
  let suggestedRoles = [];
  const listeners = new AbortController();
  const { signal } = listeners;
  const feedback = form.querySelector("#onboarding-feedback");
  const skip = form.querySelector("#skip");
  const exitWithoutSaving = form.querySelector("#onboarding-exit");
  let saving = false;
  let completed = initial.completed;

  function listen(target, type, handler) {
    target?.addEventListener(type, handler, { signal });
  }

  const rolesByGoal = {
    discover: ["specialist", "student", "freelance", "researcher"],
    share: ["builder", "freelance", "specialist", "student"],
    needs: ["researcher", "professor", "specialist", "student"],
    support: ["mentor", "investor", "freelance", "builder"],
  };

  const sourcePrompts = {
    instagram: "اسم صفحه یا حساب کاربری را به یاد دارید؟",
    telegram: "اسم کانال یا گروه را به یاد دارید؟",
    linkedin: "اسم صفحه یا نویسندهٔ پست را به یاد دارید؟",
    event: "اسم دانشگاه یا رویداد چه بود؟",
    media: "اسم سایت یا رسانه را به یاد دارید؟",
    ai: "اسم ابزار هوش مصنوعی چه بود؟",
    other: "دوست دارید بگویید از چه راهی؟",
  };

  function show(view, focusHeading = true) {
    for (const close of closeDropdowns) close();
    showError("");
    if (exitWithoutSaving) exitWithoutSaving.hidden = true;
    if (view !== "done") {
      step = view;
      next.textContent = view === 2 ? "پایان فرم" : "ادامه";
      previous.hidden = view === 0;
    }
    for (const panel of views) {
      panel.hidden = panel.dataset.view !== String(view);
    }
    for (const item of navigation) {
      const index = Number(item.dataset.step);
      if (index === view) item.setAttribute("aria-current", "step");
      else item.removeAttribute("aria-current");
      item.toggleAttribute("data-completed", finished.has(index));
    }
    actions.hidden = view === "done";
    progress.hidden = view === "done";
    skip.textContent = completed ? "انصراف" : "بعداً تکمیل می‌کنم";
    if (view === 1) updateSuggestedRoles();
    if (view === "done" && !destination) {
      form.querySelector("#result-title").textContent = "اطلاعات تکمیلی شما ثبت شد";
      form.querySelector("#result-detail").textContent = "هر زمان خواستید می‌توانید پاسخ‌های خود را ویرایش کنید.";
    }
    if (focusHeading) {
      const heading = views.find(panel => !panel.hidden).querySelector("[data-heading]");
      heading.focus({ preventScroll: true });
      if (form.getBoundingClientRect().top < 0) form.scrollIntoView({ block: "start" });
    }
  }

  function updateSuggestedRoles() {
    const goalLists = [...form.querySelectorAll('input[name="goal"]:checked')].map(input => rolesByGoal[input.value]);
    const recommendations = new Set();
    for (let rank = 0; rank < 4; rank++) {
      for (const list of goalLists) recommendations.add(list[rank]);
    }
    suggestedRoles = [...recommendations].slice(0, goalLists.length > 1 ? 5 : 4);
    const orderedRoles = suggestedRoles.map(value => roles.find(input => input.value === value));
    orderedRoles.push(...roles.filter(input => !suggestedRoles.includes(input.value)));
    for (const input of orderedRoles) roleList.append(input.closest("label"));
    setRoleDetails();
  }

  function setRoleDetails() {
    const selected = new Set(roles.filter(input => input.checked).map(input => input.value));
    const hasSuggestions = suggestedRoles.length > 0;
    for (const input of roles) {
      const recommended = suggestedRoles.includes(input.value);
      input.disabled = selected.size === 2 && !input.checked;
      input.closest("label").hidden = hasSuggestions && !showAllRoles && !recommended && !input.checked;
    }
    roleToggle.hidden = !hasSuggestions;
    roleToggle.setAttribute("aria-expanded", String(showAllRoles));
    roleToggle.textContent = showAllRoles ? "فقط نقش‌های پیشنهادی" : "همهٔ نقش‌ها";
    roleHint.textContent = selected.size === 2
      ? "دو نقش انتخاب شد. برای تغییر، یکی را بردارید."
      : hasSuggestions && !showAllRoles ? "پیشنهاد متناسب با هدفتان · تا دو نقش" : "تا دو نقش انتخاب کنید.";
    for (const group of details) {
      group.hidden = !group.dataset.roles.split(" ").some(value => selected.has(value));
      group.disabled = group.hidden;
    }
    const relevantDetails = details.filter(group => !group.hidden);
    roleExtra.hidden = relevantDetails.length === 0;
    if (roleExtra.hidden) return;
    const topics = relevantDetails.map(group => group.dataset.topic).join("، ");
    const hasDetails = relevantDetails.some(group => [...group.querySelectorAll("input, select")].some(input => input.value.trim()));
    roleExtraLabel.textContent = hasDetails ? "ویرایش اطلاعات نقش شما" : completeRoleLabel;
    roleDialogLabel.textContent = "اطلاعات «" + topics + "»";
  }

  function updateFields() {
    const query = normalizeFieldName(filter.value);
    let exactMatch = false;
    for (const label of fieldList.children) {
      const input = label.querySelector("input");
      const name = normalizeFieldName(label.textContent);
      exactMatch ||= name === query;
      label.hidden = !name.includes(query) && !input.checked;
    }
    addField.hidden = !/[\p{L}\p{N}]/u.test(query) || exactMatch;
    addFieldLabel.textContent = addField.hidden ? "" : "افزودن «" + filter.value.trim() + "»";
  }

  function selectEnteredField() {
    const name = filter.value.trim().replace(/\s+/gu, " ");
    const existing = [...fieldList.children].find(label => normalizeFieldName(label.textContent) === normalizeFieldName(name));
    if (existing) {
      existing.querySelector("input").checked = true;
      fieldStatus.textContent = "«" + name + "» انتخاب شد.";
    } else if (!addField.hidden) {
      if (fieldList.querySelectorAll('[name="custom-field"]:checked').length >= 8) {
        showError("حداکثر هشت حوزهٔ دیگر می‌توانید اضافه کنید.");
        return;
      }
      addCustomField(name);
      fieldStatus.textContent = "«" + name + "» اضافه شد.";
    } else {
      return;
    }
    filter.value = "";
    updateFields();
    filter.focus();
  }

  function addCustomField(name) {
    const label = document.createElement("label");
    label.className = "chip custom-field";
    const input = document.createElement("input");
    input.type = "checkbox";
    input.name = "custom-field";
    input.value = name;
    input.checked = true;
    const title = document.createElement("span");
    title.textContent = name;
    label.append(input, title);
    fieldList.prepend(label);
  }

  function updateSource(value) {
    if (activeSource) sourceAnswers.set(activeSource, sourceExtraInput.value);
    activeSource = value;
    sourceExtra.hidden = !sourcePrompts[value];
    sourceExtraInput.disabled = sourceExtra.hidden;
    sourceExtraLabel.textContent = sourcePrompts[value] ?? "";
    sourceExtraInput.value = sourceAnswers.get(value) ?? "";
  }

  function setupDropdown(dropdown) {
    const trigger = dropdown.querySelector("button");
    const display = dropdown.querySelector(".dropdown-value");
    const placeholder = display.textContent;
    const list = dropdown.querySelector('[role="listbox"]');
    const options = [...list.querySelectorAll('[role="option"]')];
    const input = dropdown.querySelector('input[type="hidden"]');
    const dialog = dropdown.closest("dialog");
    let active = 0;

    function highlight(index) {
      active = Math.max(0, Math.min(options.length - 1, index));
      const option = options[active];
      list.setAttribute("aria-activedescendant", option.id);
      for (const item of options) item.toggleAttribute("data-active", item === option);

      const optionRect = option.getBoundingClientRect();
      const listRect = list.getBoundingClientRect();
      const top = listRect.top + list.clientTop;
      const bottom = top + list.clientHeight;
      if (optionRect.top < top) list.scrollTop += optionRect.top - top;
      if (optionRect.bottom > bottom) list.scrollTop += optionRect.bottom - bottom;
    }

    function positionList() {
      const anchor = trigger.getBoundingClientRect();
      const root = document.documentElement;
      const layoutHeight = root.clientHeight;
      if (!dialog) {
        const below = layoutHeight - anchor.bottom;
        const above = below < 238 && anchor.top > below;
        dropdown.toggleAttribute("data-above", above);
        list.style.maxHeight = Math.min(285, Math.max(115, (above ? anchor.top : below) - 14)) + "px";
        return true;
      }

      const viewport = window.visualViewport;
      const viewportTop = viewport?.offsetTop ?? 0;
      const viewportBottom = viewportTop + (viewport?.height ?? layoutHeight);
      // A left-side RTL scrollbar shifts the fixed-position origin.
      const layoutLeft = root.getBoundingClientRect().left + window.scrollX;
      const viewportLeft = layoutLeft + (viewport?.offsetLeft ?? 0);
      const viewportRight = viewportLeft + (viewport?.width ?? root.clientWidth);
      const bounds = dialog.getBoundingClientRect();
      if (anchor.bottom <= Math.max(bounds.top, viewportTop) ||
          anchor.top >= Math.min(bounds.bottom, viewportBottom)) {
        return false;
      }

      const gap = 6;
      const margin = 10;
      const maxHeight = 178;
      const roomBelow = viewportBottom - anchor.bottom - gap - margin;
      const roomAbove = anchor.top - viewportTop - gap - margin;
      const above = roomBelow < maxHeight && roomAbove > roomBelow;
      const available = above ? roomAbove : roomBelow;
      if (available < 40) return false;

      const width = Math.min(anchor.width, viewportRight - viewportLeft - 2 * margin);
      const left = Math.max(viewportLeft + margin, Math.min(anchor.right - width, viewportRight - margin - width));
      Object.assign(list.style, {
        width: width + "px",
        left: (left - layoutLeft) + "px",
        top: above ? "auto" : (anchor.bottom + gap) + "px",
        bottom: above ? (layoutHeight - anchor.top + gap) + "px" : "auto",
        maxHeight: Math.min(maxHeight, available) + "px",
      });
      return true;
    }

    function open(preferLast = false) {
      if (!positionList()) return;
      list.hidden = false;
      trigger.setAttribute("aria-expanded", "true");
      const selected = options.findIndex(option => option.dataset.value === input.value);
      highlight(selected >= 0 ? selected : preferLast ? options.length - 1 : 0);
      list.focus({ preventScroll: true });
    }

    function close(restoreFocus = false) {
      if (list.hidden) return;
      list.hidden = true;
      trigger.setAttribute("aria-expanded", "false");
      if (restoreFocus) trigger.focus({ preventScroll: true });
    }

    function select(option) {
      input.value = option.dataset.value;
      display.textContent = input.value ? option.textContent : placeholder;
      for (const item of options) item.setAttribute("aria-selected", String(item === option));
      close(true);
    }

    listen(trigger, "click", () => {
      if (list.hidden) open();
      else close(true);
    });
    listen(trigger, "keydown", event => {
      if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
      event.preventDefault();
      open(event.key === "ArrowUp");
    });
    listen(list, "keydown", event => {
      switch (event.key) {
        case "ArrowDown": highlight(active + 1); break;
        case "ArrowUp": highlight(active - 1); break;
        case "Home": highlight(0); break;
        case "End": highlight(options.length - 1); break;
        case "Enter":
        case " ": select(options[active]); break;
        case "Escape": close(true); break;
        default: return;
      }
      event.preventDefault();
    });
    listen(list, "click", event => {
      const option = event.target.closest('[role="option"]');
      if (option) select(option);
    });
    listen(dropdown, "focusout", event => {
      if (event.relatedTarget && !dropdown.contains(event.relatedTarget)) close();
    });
    listen(document, "pointerdown", event => {
      if (!dropdown.contains(event.target)) close();
    });
    if (dialog) {
      const reposition = () => {
        if (!list.hidden && !positionList()) close();
      };
      listen(dialog, "scroll", reposition);
      listen(window, "resize", reposition);
      listen(window.visualViewport, "resize", reposition);
      listen(window.visualViewport, "scroll", reposition);
    }
    const current = options.find((option) => option.dataset.value === input.value);
    if (current) {
      display.textContent = input.value ? current.textContent : placeholder;
      for (const option of options) option.setAttribute("aria-selected", String(option === current));
    }
    return close;
  }

  function showError(message) {
    feedback.textContent = message;
    feedback.hidden = !message;
  }

  function collectAnswers() {
    const data = new FormData(form);
    return Object.fromEntries([...new Set(data.keys())].map((name) => [name, data.getAll(name)]));
  }

  async function persist(nextStep, submit, leave = false) {
    if (saving) return false;
    if (completed && !submit) return true;
    showError("");
    const answers = collectAnswers();
    const payload = { answers, step: nextStep, completed: submit };
    saving = true;
    next.disabled = true;
    skip.disabled = true;
    previous.disabled = true;
    for (const item of navigation) item.disabled = true;
    form.setAttribute("aria-busy", "true");

    try {
      const response = await fetch(SUPPLEMENTARY_PROFILE_API, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal,
      });
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(data?.message || "ذخیره اطلاعات ممکن نشد.");
      }
      if (submit) completed = true;
      return true;
    } catch (error) {
      if (!signal.aborted) {
        showError(error instanceof Error && error.name !== "TypeError" ? error.message : "ارتباط برقرار نشد. دوباره تلاش کنید.");
        if (leave && exitWithoutSaving) exitWithoutSaving.hidden = false;
      }
      return false;
    } finally {
      if (!signal.aborted) {
        saving = false;
        next.disabled = false;
        skip.disabled = false;
        previous.disabled = false;
        for (const item of navigation) item.disabled = false;
        form.removeAttribute("aria-busy");
      }
    }
  }

  async function advance(event) {
    event.preventDefault();
    if (event.target !== form || actions.hidden || roleDialog.open || saving) return;
    const target = Math.min(2, step + 1);
    if (!(await persist(target, step === 2)) || signal.aborted) return;
    finished.add(step);
    show(step === 2 ? "done" : target);
  }

  async function skipForNow() {
    if (await persist(step, false, true)) {
      if (signal.aborted) return;
      if (destination) window.location.assign(destination);
      else if (completed) show("done");
      else showError("پاسخ‌ها به‌صورت پیش‌نویس ذخیره شد.");
    }
  }

  listen(form, "change", event => {
    switch (event.target.name) {
      case "role": setRoleDetails(); break;
      case "field": updateFields(); break;
      case "custom-field": updateFields(); break;
      case "source": updateSource(event.target.value); break;
    }
  });

  listen(form, "submit", advance);

  for (const item of navigation) {
    listen(item, "click", () => show(Number(item.dataset.step)));
  }
  listen(filter, "input", updateFields);
  listen(filter, "keydown", event => {
    if (event.key !== "Enter" || event.isComposing) return;
    event.preventDefault();
    selectEnteredField();
  });
  listen(addField, "click", selectEnteredField);
  listen(roleToggle, "click", () => {
    showAllRoles = !showAllRoles;
    setRoleDetails();
  });
  listen(roleExtra, "click", () => roleDialog.showModal());
  listen(form.querySelector("#close-role-details"), "click", () => roleDialog.close());
  listen(roleDialog, "close", () => {
    for (const close of closeDropdowns) close();
    setRoleDetails();
  });
  listen(previous, "click", () => show(step - 1));
  listen(skip, "click", skipForNow);
  listen(form.querySelector("#onboarding-edit"), "click", () => {
    show(0);
  });

  for (const input of form.querySelectorAll("input[name]")) {
    const values = initial.answers[input.name] ?? [];
    if (input.type === "checkbox" || input.type === "radio") {
      input.checked = values.includes(input.value);
    } else {
      input.value = values[0] ?? "";
    }
  }
  for (const name of [...(initial.answers["custom-field"] ?? [])].reverse()) addCustomField(name);
  const selectedSource = initial.answers.source?.[0] ?? "";
  if (selectedSource) sourceAnswers.set(selectedSource, initial.answers["source-details"]?.[0] ?? "");
  updateSource(selectedSource);
  const closeDropdowns = [...form.querySelectorAll("[data-dropdown]")].map(setupDropdown);

  setRoleDetails();
  updateFields();
  show(initial.completed ? "done" : initial.step, false);
  return () => {
    listeners.abort();
    if (roleDialog.open) roleDialog.close();
    for (const field of fieldList.querySelectorAll(".custom-field")) field.remove();
  };
}
