/* ============================================================================
   포트폴리오 애플리케이션 로직
   ============================================================================ */

class PortfolioApp {
  constructor() {
    // DOM 요소
    this.fileTree = document.getElementById("fileTree");
    this.tabBar = document.getElementById("tabBar");
    this.editorView = document.getElementById("editorView");
    this.themeToggle = document.getElementById("themeToggle");
    this.searchModal = document.getElementById("searchModal");
    this.searchInput = document.getElementById("searchInput");
    this.searchResults = document.getElementById("searchResults");
    this.sidebar = document.getElementById("sidebar");
    this.sidebarToggle = document.getElementById("sidebarToggle");
    this.mobileMenuToggle = document.getElementById("mobileMenuToggle");
    this.sidebarOverlay = document.getElementById("sidebarOverlay");
    this.statusPath = document.getElementById("statusPath");
    this.statusViewMode = document.getElementById("statusViewMode");

    // 상태
    this.openTabs = [];
    this.activeTab = null;
    this.viewMode = "preview"; // "preview" 또는 "code"
    // 처음 열었을 때는 모든 폴더를 펼쳐서 보여준다
    this.expandedFolders = new Set(this.collectFolderNames(portfolio.tree));

    // 초기화
    this.init();
  }

  init() {
    this.loadTheme();
    this.renderTree();
    this.attachEventListeners();

    // 기본으로 시작하기 파일 열기
    this.openFile("start");
  }

  // ========================================================================
  // 테마 관리
  // ========================================================================

  loadTheme() {
    try {
      const saved = localStorage.getItem("theme") || "dark";
      document.documentElement.setAttribute("data-theme", saved);
      this.updateThemeToggleIcon(saved);
    } catch (e) {
      console.warn("localStorage 접근 실패, 기본 테마 사용");
      document.documentElement.setAttribute("data-theme", "dark");
    }
  }

  toggleTheme() {
    const current =
      document.documentElement.getAttribute("data-theme") || "dark";
    const next = current === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);

    try {
      localStorage.setItem("theme", next);
    } catch (e) {
      console.warn("localStorage 저장 실패");
    }

    this.updateThemeToggleIcon(next);
  }

  updateThemeToggleIcon(theme) {
    this.themeToggle.querySelector(".icon").textContent =
      theme === "dark" ? "☀️" : "🌙";
  }

  // ========================================================================
  // 파일 트리 렌더링
  // ========================================================================

  renderTree() {
    this.fileTree.innerHTML = "";
    portfolio.tree.forEach((item) => {
      this.renderTreeItem(item, this.fileTree, "");
    });
    this.updateFileTreeActive();
  }

  // 트리 안의 모든 폴더명을 재귀적으로 모은다(초기 전체 펼침용)
  collectFolderNames(items) {
    const names = [];
    items.forEach((item) => {
      if (item.type === "folder") {
        names.push(item.name);
        if (item.children) {
          names.push(...this.collectFolderNames(item.children));
        }
      }
    });
    return names;
  }

  renderTreeItem(item, parentElement, path) {
    const li = document.createElement("li");
    li.className = "tree-item";
    li.dataset.id = item.id || item.name;

    const div = document.createElement("div");
    div.className = "tree-item-content";

    if (item.type === "folder") {
      // 폴더
      const toggle = document.createElement("button");
      toggle.className = "tree-toggle";
      toggle.innerHTML = this.expandedFolders.has(item.name) ? "▼" : "▶";
      toggle.addEventListener("click", (e) => {
        e.stopPropagation();
        this.toggleFolder(item.name);
        this.renderTree();
      });

      const icon = document.createElement("span");
      icon.className = "tree-icon";
      icon.textContent = "📁";

      const label = document.createElement("span");
      label.className = "tree-label";
      label.textContent = item.name;

      div.appendChild(toggle);
      div.appendChild(icon);
      div.appendChild(label);
      li.appendChild(div);

      // 폴더명 영역을 클릭해도 토글 버튼과 동일하게 펼침/접기 (토글 버튼 클릭은 stopPropagation으로 중복 방지)
      div.addEventListener("click", () => {
        this.toggleFolder(item.name);
        this.renderTree();
      });

      // 자식 요소
      if (this.expandedFolders.has(item.name) && item.children) {
        const ul = document.createElement("ul");
        ul.className = "tree-children";
        item.children.forEach((child) => {
          this.renderTreeItem(child, ul, item.name);
        });
        li.appendChild(ul);
      }
    } else {
      // 파일
      const toggle = document.createElement("button");
      toggle.className = "tree-toggle";
      toggle.style.opacity = "0"; // 토글 자리 차지하지만 보이지 않음
      toggle.disabled = true;

      const icon = document.createElement("span");
      icon.className = "tree-icon";
      icon.textContent = this.getFileIcon(item.name, item.id);

      const label = document.createElement("span");
      label.className = "tree-label";
      label.textContent = item.name;

      div.appendChild(toggle);
      div.appendChild(icon);
      div.appendChild(label);

      div.addEventListener("click", () => this.openFile(item.id));

      li.appendChild(div);
    }

    parentElement.appendChild(li);
  }

  toggleFolder(folderName) {
    if (this.expandedFolders.has(folderName)) {
      this.expandedFolders.delete(folderName);
    } else {
      this.expandedFolders.add(folderName);
    }
  }

  getFileIcon(filename, fileId) {
    // 임의의 회사명.md는 파일명 키워드로 구분할 수 없으므로, 트리 경로로 "경력" 하위인지 먼저 판별한다
    if (fileId) {
      const path = getFilePathInTree(fileId);
      if (path && path.includes("경력/")) return "🏢";
    }
    if (filename.includes("시작")) return "🏠";
    if (filename.includes("자기")) return "👤";
    if (filename.includes("프로젝트")) return "📦";
    if (filename.includes("기술")) return "🛠";
    if (filename.includes("학력")) return "🎓";
    if (filename.includes("연락")) return "📞";
    return "📄";
  }

  // ========================================================================
  // 파일 열기 / 탭 관리
  // ========================================================================

  openFile(fileId) {
    // 이미 열려있는지 확인
    const existing = this.openTabs.find((t) => t.id === fileId);
    if (existing) {
      this.setActiveTab(fileId);
    } else {
      const file = getFile(fileId);
      if (!file) return;

      this.openTabs.push({
        id: fileId,
        name: file.name,
      });

      this.setActiveTab(fileId);
    }

    this.renderTabs();
    this.renderContent();
    this.updateFileTreeActive();
  }

  closeTab(fileId) {
    this.openTabs = this.openTabs.filter((t) => t.id !== fileId);

    if (this.activeTab === fileId) {
      this.activeTab = this.openTabs[this.openTabs.length - 1]?.id || null;
    }

    this.renderTabs();
    if (this.activeTab) {
      this.renderContent();
    } else {
      this.editorView.innerHTML =
        '<div class="welcome-message"><p>파일을 선택하여 시작하세요</p></div>';
    }
    this.updateFileTreeActive();
  }

  setActiveTab(fileId) {
    this.activeTab = fileId;
  }

  // ========================================================================
  // 탭바 렌더링
  // ========================================================================

  renderTabs() {
    this.tabBar.innerHTML = "";

    this.openTabs.forEach((tab) => {
      const tabEl = document.createElement("div");
      tabEl.className = `tab ${tab.id === this.activeTab ? "active" : ""}`;
      tabEl.addEventListener(
        "click",
        () => this.setActiveTab(tab.id) || this.renderContent(),
      );

      const icon = document.createElement("span");
      icon.className = "tab-icon";
      icon.textContent = this.getFileIcon(tab.name, tab.id);

      const label = document.createElement("span");
      label.className = "tab-label";
      label.textContent = tab.name;

      const closeBtn = document.createElement("button");
      closeBtn.className = "tab-close";
      closeBtn.textContent = "✕";
      closeBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        this.closeTab(tab.id);
      });

      tabEl.appendChild(icon);
      tabEl.appendChild(label);
      tabEl.appendChild(closeBtn);
      this.tabBar.appendChild(tabEl);
    });

    // 모바일처럼 탭이 많아 잘릴 때, 활성 탭이 보이도록 탭바만 가로 스크롤
    const activeTabEl = this.tabBar.querySelector(".tab.active");
    if (activeTabEl) {
      activeTabEl.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
  }

  updateFileTreeActive() {
    const items = this.fileTree.querySelectorAll(".tree-item-content");
    items.forEach((item) => {
      item.classList.remove("active");
    });

    const activeLi = this.fileTree.querySelector(`li[data-id="${this.activeTab}"]`);
    const activeContent = activeLi
      ? activeLi.querySelector(".tree-item-content")
      : null;
    if (activeContent) {
      activeContent.classList.add("active");
    }
  }

  // ========================================================================
  // 콘텐츠 렌더링 (Preview / Code)
  // ========================================================================

  renderContent() {
    if (!this.activeTab) {
      this.editorView.innerHTML =
        '<div class="welcome-message"><p>파일을 선택하여 시작하세요</p></div>';
      return;
    }

    const file = getFile(this.activeTab);
    if (!file) return;

    // 상태바 업데이트
    this.statusPath.textContent = file.path || "";
    this.statusViewMode.textContent =
      this.viewMode === "preview" ? "Preview" : "Code";

    if (this.viewMode === "preview") {
      this.renderPreview(file);
    } else {
      this.renderCode(file);
    }
  }

  renderPreview(file) {
    const div = document.createElement("div");
    div.className = "content-view";

    if (!file.sections || !Array.isArray(file.sections)) {
      div.textContent = "콘텐츠 없음";
      this.editorView.innerHTML = "";
      this.editorView.appendChild(div);
      return;
    }

    file.sections.forEach((section) => {
      const el = this.renderSection(section);
      if (el) div.appendChild(el);
    });

    this.editorView.innerHTML = "";
    this.editorView.appendChild(div);

    // 카드 클릭 이벤트
    this.editorView.querySelectorAll(".card").forEach((card) => {
      const fileId = card.dataset.fileId;
      if (fileId && fileId !== "null") {
        card.addEventListener("click", () => this.openFile(fileId));
        card.style.cursor = "pointer";
      }

      // 이력서 다운로드 버튼
      if (card.dataset.isDownload) {
        card.addEventListener("click", () => this.downloadResume());
      }
    });

    // 버튼 클릭 이벤트
    this.editorView.querySelectorAll(".view-button").forEach((btn) => {
      if (btn.dataset.isDownload) {
        btn.addEventListener("click", () => this.downloadResume());
      }
    });

    // 프로필 아바타 크기를 옆 리스트 높이에 맞춤
    this.editorView.querySelectorAll(".profile-section").forEach((section) => {
      const avatar = section.querySelector(".profile-avatar");
      if (!avatar) return;

      if (avatar.complete) {
        this.syncProfileAvatarSize(section);
      } else {
        avatar.addEventListener(
          "load",
          () => this.syncProfileAvatarSize(section),
          { once: true },
        );
      }
    });
  }

  // 리스트의 실제 렌더링 높이를 측정해 아바타의 width/height에 그대로 적용한다(1:1 비율 유지).
  // CSS의 align-items:stretch + aspect-ratio만으로는 리스트 폭이 줄고(→ 줄바꿈 증가 → 높이 증가)
  // 아바타가 다시 커지는 순환 피드백이 발생해, 측정값을 직접 대입하는 방식으로 처리한다.
  syncProfileAvatarSize(section) {
    const avatar = section.querySelector(".profile-avatar");
    const list = section.querySelector("ul");
    if (!avatar || !list) return;

    // 모바일(세로 배치)에서는 CSS의 고정 크기를 그대로 쓰도록 인라인 스타일을 비운다
    if (window.innerWidth <= 480) {
      avatar.style.width = "";
      avatar.style.height = "";
      return;
    }

    const listHeight = list.offsetHeight;
    if (listHeight > 0) {
      avatar.style.width = `${listHeight}px`;
      avatar.style.height = `${listHeight}px`;
    }
  }

  // "==강조==" 표시를 형광펜(<mark class="hl">)으로 바꿔 el에 붙인다.
  // innerHTML 대신 텍스트 노드로 붙여서 데이터의 특수문자가 HTML로 해석되지 않게 한다.
  // ==형광펜== 은 <mark class="hl">, **글자 강조** 는 <strong class="em-text"> 로 바꿔 넣는다.
  appendRichText(el, text) {
    const parts = String(text ?? "").split(/(==.+?==|\*\*.+?\*\*)/g);
    parts.forEach((part) => {
      if (!part) return;
      if (/^==.+==$/.test(part)) {
        const mark = document.createElement("mark");
        mark.className = "hl";
        mark.textContent = part.slice(2, -2);
        el.appendChild(mark);
      } else if (/^\*\*.+\*\*$/.test(part)) {
        const strong = document.createElement("strong");
        strong.className = "em-text";
        strong.textContent = part.slice(2, -2);
        el.appendChild(strong);
      } else {
        el.appendChild(document.createTextNode(part));
      }
    });
    return el;
  }

  renderDevelopmentDetail(text) {
    const list = document.createElement("div");
    list.className = "year-dev-list";

    let currentItem = null;

    const ensureItem = () => {
      const item = document.createElement("div");
      item.className = "year-dev-item";
      list.appendChild(item);
      return item;
    };

    text.split("\n").forEach((rawLine) => {
      const trimmed = rawLine.replace(/^[\s ]+/, "");
      if (!trimmed) return;

      // 항목별 성과와 사용 기술: "문제: …", "한 일: …", "달라진 점: …", "사용 기술: …"
      const outcome = trimmed.match(/^(문제|한 일|달라진 점|사용 기술):\s*(.+)$/);
      if (outcome) {
        if (!currentItem) currentItem = ensureItem();
        const kind = {
          문제: "problem",
          "한 일": "did",
          "달라진 점": "result",
          "사용 기술": "tech",
        }[outcome[1]];
        const row = document.createElement("div");
        row.className = `year-dev-outcome is-${kind}`;
        const label = document.createElement("span");
        label.className = "year-dev-outcome-label";
        if (kind === "tech") {
          label.textContent = outcome[1];
        } else {
          // 문·한·달 / 제·일·점이 세로로 맞도록 글자를 나눠 양 끝에 붙인다
          label.setAttribute("aria-label", outcome[1]);
          [...outcome[1].replace(/\s/g, "")].forEach((ch) => {
            const c = document.createElement("span");
            c.setAttribute("aria-hidden", "true");
            c.textContent = ch;
            label.appendChild(c);
          });
        }
        const text = document.createElement("span");
        text.className = "year-dev-outcome-text";
        this.appendRichText(text, outcome[2]);
        row.appendChild(label);
        row.appendChild(text);

        // 사용 기술은 특정 업무가 아니라 그해 전체에 해당하므로 따로 묶는다
        if (kind === "tech") {
          const techItem = document.createElement("div");
          techItem.className = "year-dev-item year-dev-tech";
          techItem.appendChild(row);
          list.appendChild(techItem);
          currentItem = techItem;
          return;
        }

        // 문제·한 일·달라진 점은 한 상자(요약 묶음)로 모은다
        let summary = currentItem.lastElementChild;
        if (!summary || !summary.classList.contains("year-dev-summary")) {
          summary = document.createElement("div");
          summary.className = "year-dev-summary";
          currentItem.appendChild(summary);
        }
        summary.appendChild(row);
        return;
      }

      if (trimmed.startsWith("- ")) {
        currentItem = ensureItem();
        const title = document.createElement("div");
        title.className = "year-dev-title";
        this.appendRichText(title, trimmed.slice(2));
        currentItem.appendChild(title);
      } else if (trimmed.startsWith(":")) {
        if (!currentItem) currentItem = ensureItem();
        const detail = document.createElement("div");
        detail.className = "year-dev-detail";
        this.appendRichText(detail, trimmed.slice(1).trim());
        currentItem.appendChild(detail);
      } else {
        if (!currentItem) currentItem = ensureItem();
        const plain = document.createElement("div");
        plain.className = "year-dev-detail is-continued";
        this.appendRichText(plain, trimmed);
        currentItem.appendChild(plain);
      }
    });

    return list;
  }

  renderSection(section) {
    const container = document.createElement("div");

    switch (section.type) {
      case "heading":
        const h = document.createElement(`h${section.level || 1}`);
        h.textContent = section.content;
        return h;

      case "paragraph":
        const p = document.createElement("p");
        this.appendRichText(p, section.content);
        return p;

      case "note": {
        const note = document.createElement("p");
        note.className = "content-note";
        this.appendRichText(note, section.content);
        return note;
      }

      case "list":
        const ul = document.createElement("ul");
        (section.items || []).forEach((item) => {
          const li = document.createElement("li");
          this.appendRichText(li, item);
          ul.appendChild(li);
        });
        return ul;

      case "detail-list": {
        const wrapper = document.createElement("div");
        wrapper.className = "detail-list";

        (section.items || []).forEach((item) => {
          const entry = document.createElement("div");
          entry.className = "detail-list-item";

          const title = document.createElement("div");
          title.className = "detail-list-title";
          title.textContent = item.title;

          const detail = document.createElement("div");
          detail.className = "detail-list-detail";
          this.appendRichText(detail, item.detail);

          entry.appendChild(title);
          entry.appendChild(detail);
          wrapper.appendChild(entry);
        });

        return wrapper;
      }

      case "profile": {
        const wrapper = document.createElement("div");
        wrapper.className = "profile-section";

        if (section.avatar) {
          const avatar = document.createElement("img");
          avatar.className = "profile-avatar";
          avatar.src = section.avatar;
          avatar.alt = section.avatarAlt || "프로필 아바타";
          wrapper.appendChild(avatar);
        }

        const infoList = document.createElement("ul");
        (section.items || []).forEach((item) => {
          const li = document.createElement("li");
          this.appendRichText(li, item);
          infoList.appendChild(li);
        });
        wrapper.appendChild(infoList);

        return wrapper;
      }

      case "table":
        const tableWrapper = document.createElement("div");
        tableWrapper.className = "table-wrapper";
        const table = document.createElement("table");

        // "항목 | 내용" 머리행은 정보가 없어 숨기고, 항목-값 표 스타일을 적용한다
        const isKeyValue =
          section.headers?.[0] === "항목" && section.headers?.[1] === "내용";
        if (isKeyValue) table.classList.add("kv-table");
        // 3칸 이상 목록형 표(학력·교육 이력)는 모바일에서 행마다 카드처럼 쌓아 보여 준다
        else if ((section.headers?.length || 0) >= 3) table.classList.add("stack-table");

        if (section.headers && !isKeyValue) {
          const thead = document.createElement("thead");
          const tr = document.createElement("tr");
          section.headers.forEach((h) => {
            const th = document.createElement("th");
            th.textContent = h;
            tr.appendChild(th);
          });
          thead.appendChild(tr);
          table.appendChild(thead);
        }

        if (section.rows) {
          const tbody = document.createElement("tbody");
          section.rows.forEach((row) => {
            const tr = document.createElement("tr");
            row.forEach((cell) => {
              const td = document.createElement("td");
              if (cell === "-") td.classList.add("is-empty");
              this.appendRichText(td, cell);
              tr.appendChild(td);
            });
            tbody.appendChild(tr);
          });
          table.appendChild(tbody);
        }

        tableWrapper.appendChild(table);
        return tableWrapper;

      case "contribution-graph": {
        const eduFile = getFile("edu");
        const tableSection = eduFile?.sections?.find(
          (s) => s.type === "table" && s.headers?.[0] === "교육명",
        );
        return this.renderContributionGraph(tableSection?.rows || []);
      }

      // 시작하기 핵심 요약: 통계 칸 + 연도별 대표 성과(누르면 해당 경력 파일로 이동)
      case "summary": {
        const box = document.createElement("div");
        box.className = "summary-box";

        const stats = document.createElement("div");
        stats.className = "summary-stats";
        (section.stats || []).forEach((stat) => {
          const el = document.createElement("div");
          el.className = "summary-stat";
          [
            ["summary-stat-label", stat.label],
            ["summary-stat-value", stat.value],
            ["summary-stat-sub", stat.sub || ""],
          ].forEach(([cls, text]) => {
            const part = document.createElement("div");
            part.className = cls;
            part.textContent = text;
            el.appendChild(part);
          });
          stats.appendChild(el);
        });
        box.appendChild(stats);

        if (section.highlights?.length) {
          const title = document.createElement("div");
          title.className = "summary-title";
          title.textContent = section.title || "";
          box.appendChild(title);

          const ul = document.createElement("ul");
          ul.className = "summary-highlights";
          section.highlights.forEach((h) => {
            const li = document.createElement("li");
            const year = document.createElement("span");
            year.className = "summary-year";
            year.textContent = h.year;
            const text = document.createElement("span");
            text.className = "summary-text";
            this.appendRichText(text, h.text);
            li.appendChild(year);
            li.appendChild(text);
            if (h.fileId) {
              li.classList.add("is-link");
              li.addEventListener("click", () => this.openFile(h.fileId));
            }
            ul.appendChild(li);
          });
          box.appendChild(ul);
        }
        return box;
      }

      case "cards":
        const cardsDiv = document.createElement("div");
        cardsDiv.className = "card-container";

        (section.items || []).forEach((item) => {
          const card = document.createElement("div");
          card.className = "card";
          card.dataset.fileId = item.fileId || "null";
          if (item.isDownload) card.dataset.isDownload = "true";

          const title = document.createElement("div");
          title.className = "card-title";
          title.textContent = item.title;

          const desc = document.createElement("div");
          desc.className = "card-desc";
          this.appendRichText(desc, item.description);

          card.appendChild(title);
          card.appendChild(desc);
          cardsDiv.appendChild(card);
        });

        return cardsDiv;

      case "tags":
        const tagsDiv = document.createElement("div");
        tagsDiv.className = "tag-container";

        (section.items || []).forEach((tag) => {
          const tagEl = document.createElement("span");
          tagEl.className = "tag";
          tagEl.textContent = tag;
          tagsDiv.appendChild(tagEl);
        });

        return tagsDiv;

      case "tag-groups": {
        const wrapper = document.createElement("div");
        wrapper.className = "tag-group-list";

        (section.items || []).forEach((group) => {
          const groupDiv = document.createElement("div");
          groupDiv.className = "tag-group";

          const label = document.createElement("div");
          label.className = "tag-group-label";
          label.textContent = group.category;

          const groupTagsDiv = document.createElement("div");
          groupTagsDiv.className = "tag-container";
          (group.tags || []).forEach((tag) => {
            const tagEl = document.createElement("span");
            tagEl.className = "tag";
            tagEl.textContent = tag;
            groupTagsDiv.appendChild(tagEl);
          });

          groupDiv.appendChild(label);
          groupDiv.appendChild(groupTagsDiv);
          wrapper.appendChild(groupDiv);
        });

        return wrapper;
      }

      case "year-cards": {
        const list = document.createElement("div");
        list.className = "year-card-list";

        // 연도 내림차순(최신순) 정렬 — 데이터 입력 순서에 의존하지 않는다
        const sorted = [...(section.items || [])].sort(
          (a, b) => (b.year || 0) - (a.year || 0),
        );

        sorted.forEach((item, idx) => {
          const expanded = idx < 3; // 최신 3개만 기본 펼침

          const card = document.createElement("div");
          card.className = "year-card-item" + (expanded ? " expanded" : "");

          const header = document.createElement("button");
          header.type = "button";
          header.className = "year-card-header";
          header.setAttribute("aria-expanded", String(expanded));
          header.setAttribute("aria-controls", `year-card-body-${idx}`);

          const arrow = document.createElement("span");
          arrow.className = "year-card-arrow";
          arrow.textContent = "▸";

          const yearEl = document.createElement("span");
          yearEl.className = "year-card-year";
          yearEl.textContent = item.year;

          const titleEl = document.createElement("span");
          titleEl.className = "year-card-title";
          titleEl.textContent = item.projectName;

          const periodEl = document.createElement("span");
          periodEl.className = "year-card-period";
          periodEl.textContent = item.period;

          header.appendChild(arrow);
          header.appendChild(yearEl);
          header.appendChild(titleEl);
          header.appendChild(periodEl);

          const body = document.createElement("div");
          body.className = "year-card-body";
          body.id = `year-card-body-${idx}`;

          // 성과를 먼저 보여 주고(강조선), 그 아래에 업무, 메모는 있을 때만 보여 준다
          if (item.achievement) {
            const result = document.createElement("p");
            result.className = "year-result";
            this.appendRichText(result, item.achievement);
            body.appendChild(result);
          }

          if (item.development) {
            body.appendChild(this.renderDevelopmentDetail(item.development));
          }

          if (item.memo) {
            const memo = document.createElement("p");
            memo.className = "year-memo";
            this.appendRichText(memo, item.memo);
            body.appendChild(memo);
          }

          header.addEventListener("click", () => {
            const isExpanded = header.getAttribute("aria-expanded") === "true";
            header.setAttribute("aria-expanded", String(!isExpanded));
            card.classList.toggle("expanded", !isExpanded);
          });

          card.appendChild(header);
          card.appendChild(body);
          list.appendChild(card);
        });

        return list;
      }

      case "links":
        const linksDiv = document.createElement("div");

        (section.items || []).forEach((link) => {
          const linkEl = document.createElement("p");
          linkEl.className = "contact-link-row";
          const a = document.createElement("a");
          a.href = link.url;
          a.textContent = link.label;
          a.target = "_blank";
          a.rel = "noopener noreferrer";
          a.style.color = "var(--color-accent)";
          a.style.textDecoration = "none";

          a.addEventListener("mouseenter", () => {
            a.style.textDecoration = "underline";
          });
          a.addEventListener("mouseleave", () => {
            a.style.textDecoration = "none";
          });

          linkEl.appendChild(a);

          // mailto 링크는 메일 앱 연결 외에 주소만 복사할 수 있는 버튼도 함께 제공
          if (link.url && link.url.startsWith("mailto:")) {
            const email = link.url.slice("mailto:".length);
            const copyBtn = document.createElement("button");
            copyBtn.type = "button";
            copyBtn.className = "icon-btn copy-email-btn";
            copyBtn.title = "이메일 주소 복사";
            copyBtn.setAttribute("aria-label", "이메일 주소 복사");
            copyBtn.innerHTML = `
              <svg class="icon copy-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <rect x="2" y="8" width="14" height="14" rx="2" ry="2"></rect>
                <path d="M20 16c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2H10c-1.1 0-2 .9-2 2"></path>
              </svg>
            `;

            copyBtn.addEventListener("click", async (e) => {
              try {
                await navigator.clipboard.writeText(email);
                this.showToastNear(
                  "이메일 주소가 복사되었습니다",
                  "success",
                  e.clientX,
                  e.clientY,
                );
              } catch (err) {
                this.showToastNear(
                  "복사에 실패했습니다. 직접 복사해 주세요.",
                  "warning",
                  e.clientX,
                  e.clientY,
                );
              }
            });

            linkEl.appendChild(copyBtn);
          }

          linksDiv.appendChild(linkEl);
        });

        return linksDiv;

      case "button":
        const btnContainer = document.createElement("p");
        const btn = document.createElement("button");
        btn.className = "view-button";
        btn.textContent = section.content;
        btn.style.padding = "8px 16px";
        btn.style.backgroundColor = "var(--color-accent)";
        btn.style.color = "white";
        btn.style.border = "none";
        btn.style.borderRadius = "4px";
        btn.style.cursor = "pointer";
        btn.style.fontWeight = "600";
        btn.style.fontSize = "13px";

        if (section.isDownload) {
          btn.dataset.isDownload = "true";
        }

        btn.addEventListener("mouseenter", () => {
          btn.style.backgroundColor = "var(--color-accent-hover)";
        });
        btn.addEventListener("mouseleave", () => {
          btn.style.backgroundColor = "var(--color-accent)";
        });

        btnContainer.appendChild(btn);
        return btnContainer;

      default:
        return null;
    }
  }

  // "교육 이력" 표의 "기간" 문자열을 시작일/종료일로 변환한다.
  // - "~"로 끝나면 종료일 없는 진행 중 구간 (예: "2026.11.23 ~")
  // - "~"로 구간이 명시된 경우 그대로 사용 (예: "2022.03 ~ 04", "2021.12 ~ 2022.01")
  // - 단일 날짜만 있으면 종료일은 추후 buildEduActivityMap에서 보정한다.
  parseEduPeriod(periodStr) {
    const str = (periodStr || "").trim();
    const trailingOpen = /~\s*$/.test(str);
    const parts = str
      .replace(/~\s*$/, "")
      .split("~")
      .map((s) => s.trim())
      .filter(Boolean);

    const parseToken = (token) =>
      token
        .split(".")
        .map((v) => parseInt(v, 10))
        .filter((n) => !isNaN(n));

    const startNums = parseToken(parts[0]);
    const start = new Date(
      startNums[0],
      (startNums[1] || 1) - 1,
      startNums[2] || 1,
    );

    if (trailingOpen || parts.length < 2) {
      return { start, end: null };
    }

    const endNums = parseToken(parts[1]);
    let endYear, endMonth, endDay;

    if (endNums.length >= 2) {
      endYear = endNums[0];
      endMonth = endNums[1];
      endDay = endNums.length >= 3 ? endNums[2] : null;
    } else {
      endYear = startNums[0];
      endMonth = endNums[0];
      endDay = null;
    }

    if (endDay === null) {
      endDay = new Date(endYear, endMonth, 0).getDate(); // 해당 월 마지막 날
    }

    return { start, end: new Date(endYear, endMonth - 1, endDay) };
  }

  formatDateKey(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  // 교육 이력 표(rows)로부터 일자별 학습 활동 맵을 만든다.
  // 종료일이 명시되지 않은 단일 날짜 항목은 다음 교육 시작일과의 간격으로 보정한다:
  // - 간격이 2주 미만이면 쉬지 않고 이어서 들은 것으로 보고 다음 시작일 전날까지 연속 처리
  // - 간격이 2주 이상이면 시작일로부터 2주만 활동한 것으로 처리
  // - 마지막 항목이면서 "진행 중" 상태이면 오늘까지 연장, 아니면 2주로 고정
  // 인프런 항목은 위 추정 대신, portfolio.inflearnActivity(실제 "연간 학습" 히트맵 데이터)로
  // 정확한 날짜의 학습량을 그대로 반영한다. 완료 과정으로 표에 기록되지 않은 학습일도 여기서 채워진다.
  buildEduActivityMap(rows) {
    const MS_PER_DAY = 86400000;
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const entries = rows
      .map((row) => {
        const [name, org, , status] = row;
        const period = row[2];
        const parsed = this.parseEduPeriod(period);
        return { name, org, status, start: parsed.start, end: parsed.end };
      })
      .sort((a, b) => a.start - b.start);

    entries.forEach((entry, i) => {
      if (entry.end) return;

      const next = entries[i + 1];
      const inProgress = (entry.status || "").includes("중");

      if (!next) {
        entry.end = inProgress
          ? today
          : new Date(entry.start.getTime() + 13 * MS_PER_DAY);
        return;
      }

      const gapDays = Math.round((next.start - entry.start) / MS_PER_DAY);
      if (gapDays < 14) {
        entry.end = new Date(next.start.getTime() - MS_PER_DAY);
        if (entry.end < entry.start) entry.end = new Date(entry.start);
      } else {
        entry.end = new Date(entry.start.getTime() + 13 * MS_PER_DAY);
      }
    });

    const dayMap = new Map();
    entries
      .filter((entry) => entry.org !== "인프런")
      .forEach((entry) => {
        const end = entry.end < entry.start ? entry.start : entry.end;
        let cur = new Date(entry.start);
        while (cur <= end) {
          const key = this.formatDateKey(cur);
          if (!dayMap.has(key)) dayMap.set(key, { count: 0, names: [] });
          const dayData = dayMap.get(key);
          dayData.count += 1;
          dayData.names.push(entry.name);
          cur = new Date(cur.getTime() + MS_PER_DAY);
        }
      });

    const inflearnActivity = portfolio.inflearnActivity || {};
    let firstInflearnDate = null;
    Object.entries(inflearnActivity).forEach(([dateKey, value]) => {
      if (!value) return;
      const level = value <= 5 ? 1 : value <= 10 ? 2 : value <= 20 ? 3 : 4;
      if (!dayMap.has(dateKey)) dayMap.set(dateKey, { count: 0, names: [] });
      const dayData = dayMap.get(dateKey);
      dayData.count = Math.max(dayData.count, level);
      dayData.names.push("인프런 학습");

      const [y, m, d] = dateKey.split("-").map((v) => parseInt(v, 10));
      const date = new Date(y, m - 1, d);
      if (!firstInflearnDate || date < firstInflearnDate) {
        firstInflearnDate = date;
      }
    });

    // 실습·프로젝트 커밋: 강의를 듣지 않은 날에도 공부한 기록이 잔디에 남도록 합친다
    const commitActivity = portfolio.commitActivity || {};
    Object.entries(commitActivity).forEach(([dateKey, repos]) => {
      const total = Object.values(repos).reduce((sum, n) => sum + n, 0);
      if (!total) return;
      const level = total <= 2 ? 1 : total <= 5 ? 2 : total <= 10 ? 3 : 4;
      if (!dayMap.has(dateKey)) dayMap.set(dateKey, { count: 0, names: [] });
      const dayData = dayMap.get(dateKey);
      dayData.count = Math.max(dayData.count, level);
      Object.entries(repos).forEach(([repo, n]) => {
        dayData.names.push(`${repo} 커밋 ${n}개`);
      });
    });

    let firstDate = entries.length ? entries[0].start : today;
    if (firstInflearnDate && firstInflearnDate < firstDate) {
      firstDate = firstInflearnDate;
    }

    return { dayMap, firstDate, lastDate: today };
  }

  // 경력 파일의 회사정보 표(회사명·재직기간)에서 재직 기간을 모은다.
  // 잔디의 빈칸이 쉰 기간이 아니라 회사에 다니던 기간임을 보여 주는 데 쓴다.
  getEmploymentPeriods() {
    const periods = [];
    Object.values(portfolio.files || {}).forEach((file) => {
      (file.sections || []).forEach((section) => {
        if (section.type !== "table" || !section.rows) return;
        const row = (label) => section.rows.find((r) => r[0] === label);
        const company = row("회사명");
        const range = row("재직기간");
        if (!company || !range) return;
        const m = range[1].match(/(\d{4})\.(\d{2})\s*~\s*(\d{4})\.(\d{2})/);
        if (!m) return;
        periods.push({
          name: company[1].replace(/\(주\)/g, "").split(" ")[0],
          start: new Date(+m[1], +m[2] - 1, 1),
          end: new Date(+m[3], +m[4], 0), // 끝 달의 마지막 날
        });
      });
    });
    return periods;
  }

  // 주 단위(weeks)와 일자별 활동 맵으로 깃허브 스타일 달력 그리드 DOM을 만든다.
  // 교육 이력 그래프의 "기본(여러 해 스크롤)" / "연도별" 뷰가 이 헬퍼를 공유한다.
  buildWeeksGrid(weeks, dayMap, year, employments = []) {
    const topRow = document.createElement("div");
    topRow.className = "contribution-top-row";

    const dayLabelsCol = document.createElement("div");
    dayLabelsCol.className = "contribution-day-labels";
    const monthSpacer = document.createElement("div");
    monthSpacer.className = "contribution-month-spacer";
    dayLabelsCol.appendChild(monthSpacer);
    ["", "Mon", "", "Wed", "", "Fri", ""].forEach((label) => {
      const el = document.createElement("div");
      el.className = "contribution-day-label";
      el.textContent = label;
      dayLabelsCol.appendChild(el);
    });

    const scrollArea = document.createElement("div");
    scrollArea.className = "contribution-scroll";

    const grid = document.createElement("div");
    grid.className = "contribution-grid";

    const monthRow = document.createElement("div");
    monthRow.className = "contribution-month-row";

    const weeksRow = document.createElement("div");
    weeksRow.className = "contribution-weeks";

    weeks.forEach((week) => {
      // 그 주에 1일이 있으면 그 달을 표시한다 (주의 첫날 기준으로 잡으면
      // 지난달로 표시되거나 달이 빠지는 문제가 있었다)
      const monthCell = document.createElement("div");
      monthCell.className = "contribution-month-label";
      const firstOfMonth = week.find(
        (d) => d.getDate() === 1 && (year === undefined || d.getFullYear() === year),
      );
      if (firstOfMonth) {
        monthCell.textContent = `${firstOfMonth.getMonth() + 1}월`;
      }
      monthRow.appendChild(monthCell);

      const weekCol = document.createElement("div");
      weekCol.className = "contribution-week";
      week.forEach((day) => {
        const key = this.formatDateKey(day);
        const data = dayMap.get(key);
        const count = data ? data.count : 0;
        const level =
          count === 0 ? 0 : count === 1 ? 1 : count === 2 ? 2 : count === 3 ? 3 : 4;

        const cell = document.createElement("div");
        cell.className = `contribution-day level-${level}`;
        // 선택한 연도 밖의 날짜(첫 주·마지막 주 앞뒤)는 칸 자리만 두고 숨긴다
        if (year !== undefined && day.getFullYear() !== year) {
          cell.classList.add("is-outside");
        }

        const dateLabel = `${day.getFullYear()}.${String(
          day.getMonth() + 1,
        ).padStart(2, "0")}.${String(day.getDate()).padStart(2, "0")}`;

        if (count > 0) {
          const names = [...new Set(data.names)];
          const nameText =
            names.length > 2
              ? `${names.slice(0, 2).join(", ")} 외 ${names.length - 2}건`
              : names.join(", ");
          cell.title = `${dateLabel} · ${nameText}`;
        } else {
          const emp = employments.find((e) => day >= e.start && day <= e.end);
          cell.title = emp ? `${dateLabel} · ${emp.name} 재직 중` : dateLabel;
        }

        weekCol.appendChild(cell);
      });
      weeksRow.appendChild(weekCol);
    });

    grid.appendChild(monthRow);
    grid.appendChild(weeksRow);

    // 재직 기간 띠: 회사에 다니던 주 아래에 막대와 회사명을 표시한다
    const weekEmp = weeks.map((week) =>
      employments.find((e) =>
        week.some(
          (d) =>
            (year === undefined || d.getFullYear() === year) &&
            d >= e.start &&
            d <= e.end,
        ),
      ),
    );
    if (weekEmp.some(Boolean)) {
      const empRow = document.createElement("div");
      empRow.className = "contribution-employment-row";
      weekEmp.forEach((emp, i) => {
        const cell = document.createElement("div");
        cell.className = "contribution-employment-cell";
        if (emp) {
          cell.classList.add("is-on");
          if (weekEmp[i - 1] !== emp) {
            cell.classList.add("is-start");
            const label = document.createElement("span");
            label.className = "contribution-employment-label";
            label.textContent = `${emp.name} 재직`;
            cell.appendChild(label);
          }
          if (weekEmp[i + 1] !== emp) cell.classList.add("is-end");
        }
        empRow.appendChild(cell);
      });
      grid.appendChild(empRow);
    }
    scrollArea.appendChild(grid);

    topRow.appendChild(dayLabelsCol);
    topRow.appendChild(scrollArea);

    return { topRow, scrollArea };
  }

  // 교육 이력을 깃허브 잔디(contribution graph) 스타일로, 연도별 탭과 함께 시각화한다.
  renderContributionGraph(rows) {
    const wrapper = document.createElement("div");
    wrapper.className = "contribution-graph";

    if (!rows || rows.length === 0) return wrapper;

    const { dayMap, firstDate, lastDate } = this.buildEduActivityMap(rows);
    const employments = this.getEmploymentPeriods();

    const minYear = firstDate.getFullYear();
    const maxYear = lastDate.getFullYear();
    const years = [];
    for (let y = maxYear; y >= minYear; y--) years.push(y);

    const topArea = document.createElement("div");
    topArea.className = "contribution-top-area";

    const mainCol = document.createElement("div");
    mainCol.className = "contribution-main";

    const countLabel = document.createElement("div");
    countLabel.className = "contribution-count-label";

    const gridHolder = document.createElement("div");
    gridHolder.className = "contribution-grid-holder";

    mainCol.appendChild(countLabel);
    mainCol.appendChild(gridHolder);

    const yearCol = document.createElement("div");
    yearCol.className = "contribution-year-col";

    const yearButtons = new Map();
    years.forEach((year) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "contribution-year-btn";
      btn.textContent = year;
      btn.addEventListener("click", () => selectYear(year));
      yearCol.appendChild(btn);
      yearButtons.set(year, btn);
    });

    const renderYear = (year) => {
      gridHolder.innerHTML = "";

      let activeDays = 0;
      dayMap.forEach((data, key) => {
        if (key.startsWith(`${year}-`) && data.count > 0) activeDays += 1;
      });
      countLabel.textContent = `${year}년 학습 활동 ${activeDays}일`;

      const yearStart = new Date(year, 0, 1);
      const yearEnd = new Date(year, 11, 31);
      const gridStart = new Date(yearStart);
      gridStart.setDate(gridStart.getDate() - gridStart.getDay());
      const gridEnd = new Date(yearEnd);
      gridEnd.setDate(gridEnd.getDate() + (6 - gridEnd.getDay()));

      const weeks = [];
      let cur = new Date(gridStart);
      while (cur <= gridEnd) {
        const week = [];
        for (let i = 0; i < 7; i++) {
          week.push(new Date(cur));
          cur.setDate(cur.getDate() + 1);
        }
        weeks.push(week);
      }

      const { topRow, scrollArea } = this.buildWeeksGrid(
        weeks,
        dayMap,
        year,
        employments,
      );
      gridHolder.appendChild(topRow);

      // 좁은 화면에서 가로 스크롤이 생기면 올해는 오늘이, 지난 해는 연말이 보이게 한다
      requestAnimationFrame(() => {
        // 오른쪽 여백(padding) 정도만 넘치는 경우는 스크롤하지 않는다
        if (scrollArea.scrollWidth - scrollArea.clientWidth <= 20) return;
        const today = new Date();
        const target =
          year === today.getFullYear()
            ? Math.floor((today - gridStart) / (7 * 24 * 60 * 60 * 1000))
            : weeks.length;
        const weekWidth = 13;
        scrollArea.scrollLeft = Math.max(
          0,
          (target + 1) * weekWidth - scrollArea.clientWidth + weekWidth * 2,
        );
      });
    };

    const selectYear = (year) => {
      yearButtons.forEach((btn, y) => {
        btn.classList.toggle("active", y === year);
      });
      renderYear(year);
    };

    selectYear(maxYear);

    // 범례는 연도 탭 높이와 무관하게 캘린더 바로 아래 붙어야 하므로
    // wrapper가 아닌 mainCol(캘린더와 같은 컬럼) 안에 넣는다.
    const legend = document.createElement("div");
    legend.className = "contribution-legend";
    const lessLabel = document.createElement("span");
    lessLabel.textContent = "적음";
    legend.appendChild(lessLabel);
    for (let i = 0; i <= 4; i++) {
      const sq = document.createElement("div");
      sq.className = `contribution-day level-${i}`;
      legend.appendChild(sq);
    }
    const moreLabel = document.createElement("span");
    moreLabel.textContent = "많음";
    legend.appendChild(moreLabel);
    if (employments.length) {
      const empKey = document.createElement("span");
      empKey.className = "contribution-legend-employment";
      empKey.textContent = "재직 기간";
      legend.appendChild(empKey);
    }
    mainCol.appendChild(legend);

    topArea.appendChild(mainCol);
    topArea.appendChild(yearCol);
    wrapper.appendChild(topArea);

    return wrapper;
  }

  renderCode(file) {
    const div = document.createElement("div");
    div.className = "code-view";

    if (!file.sections || !Array.isArray(file.sections)) {
      div.innerHTML = "// 콘텐츠 없음";
      this.editorView.innerHTML = "";
      this.editorView.appendChild(div);
      return;
    }

    const lines = this.generateCodeLines(file).map((line) =>
      line.replace(/==(.+?)==/g, "$1").replace(/\*\*(.+?)\*\*/g, "$1"),
    );
    let lineNum = 1;

    lines.forEach((content) => {
      const lineEl = document.createElement("div");
      lineEl.className = "code-line";

      const numEl = document.createElement("div");
      numEl.className = "code-line-number";
      numEl.textContent = String(lineNum).padStart(4, " ");

      const codeEl = document.createElement("div");
      codeEl.className = "code-line-content";
      codeEl.innerHTML = this.highlightCode(content);

      lineEl.appendChild(numEl);
      lineEl.appendChild(codeEl);
      div.appendChild(lineEl);

      lineNum++;
    });

    this.editorView.innerHTML = "";
    this.editorView.appendChild(div);
  }

  generateCodeLines(file) {
    const lines = [];
    const filename = file.name.replace(".md", "");
    const classname = this.toJavaClassName(filename);

    lines.push(`/**`);
    lines.push(` * ${filename}`);
    lines.push(` */`);
    lines.push(`public class ${classname} {`);
    lines.push(``);

    if (file.sections && Array.isArray(file.sections)) {
      file.sections.forEach((section, idx) => {
        if (section.type === "heading") {
          lines.push(
            `  // ═══════════════════════════════════════════════════`,
          );
          lines.push(`  // ${section.content}`);
          lines.push(
            `  // ═══════════════════════════════════════════════════`,
          );
          lines.push(``);
        } else if (
          section.type === "paragraph" ||
          section.type === "heading" ||
          section.type === "note"
        ) {
          const content = section.content || "";
          const escaped = content.replace(/"/g, '\\"');
          lines.push(`  private String content${idx} = "${escaped}";`);
        } else if (section.type === "tags" && section.items) {
          const tagList = section.items
            .map((t) => `"${t.replace(/"/g, '\\"')}"`)
            .join(", ");
          lines.push(
            `  private List<String> tags${idx} = Arrays.asList(${tagList});`,
          );
        } else if (section.type === "list" && section.items) {
          lines.push(`  private List<String> items${idx} = Arrays.asList(`);
          section.items.forEach((item, i) => {
            const escaped = item.replace(/"/g, '\\"');
            const comma = i === section.items.length - 1 ? "" : ",";
            lines.push(`    "${escaped}"${comma}`);
          });
          lines.push(`  );`);
        } else if (section.type === "profile" && section.items) {
          if (section.avatar) {
            lines.push(`  private String avatar${idx} = "${section.avatar}";`);
          }
          lines.push(`  private List<String> items${idx} = Arrays.asList(`);
          section.items.forEach((item, i) => {
            const escaped = item.replace(/"/g, '\\"');
            const comma = i === section.items.length - 1 ? "" : ",";
            lines.push(`    "${escaped}"${comma}`);
          });
          lines.push(`  );`);
        } else if (section.type === "detail-list" && section.items) {
          lines.push(
            `  private Map<String, String> tasks${idx} = new LinkedHashMap<>() {{`,
          );
          section.items.forEach((item) => {
            const title = (item.title || "").replace(/"/g, '\\"');
            const detail = (item.detail || "").replace(/"/g, '\\"');
            lines.push(`    put("${title}", "${detail}");`);
          });
          lines.push(`  }};`);
        } else if (section.type === "table" && section.rows) {
          lines.push(
            `  private Map<String, String> table${idx} = new LinkedHashMap<>() {{`,
          );
          section.rows.forEach((row) => {
            const key = (row[0] || "").replace(/"/g, '\\"');
            const value = (row[1] || "").replace(/"/g, '\\"');
            lines.push(`    put("${key}", "${value}");`);
          });
          lines.push(`  }};`);
        } else if (section.type === "tag-groups" && section.items) {
          lines.push(
            `  private Map<String, List<String>> techStack${idx} = new LinkedHashMap<>() {{`,
          );
          section.items.forEach((group) => {
            const category = (group.category || "").replace(/"/g, '\\"');
            const tagList = (group.tags || [])
              .map((t) => `"${t.replace(/"/g, '\\"')}"`)
              .join(", ");
            lines.push(`    put("${category}", Arrays.asList(${tagList}));`);
          });
          lines.push(`  }};`);
        } else if (section.type === "year-cards" && section.items) {
          const sorted = [...section.items].sort(
            (a, b) => (b.year || 0) - (a.year || 0),
          );
          sorted.forEach((item, i) => {
            const dev = (item.development || "").replace(/"/g, '\\"');
            const ach = (item.achievement || "").replace(/"/g, '\\"');
            const memo = (item.memo || "").replace(/"/g, '\\"');
            lines.push(
              `  // [${item.year}] ${item.projectName} (${item.period})`,
            );
            lines.push(`  private String development${idx}_${i} = "${dev}";`);
            lines.push(`  private String achievement${idx}_${i} = "${ach}";`);
            lines.push(`  private String memo${idx}_${i} = "${memo}";`);
          });
        }
      });
    }

    lines.push(``);
    lines.push(`}`);

    return lines;
  }

  toJavaClassName(str) {
    return str
      .replace(/\.md$/, "")
      .split(/[-_·]/)
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
      .join("");
  }

  highlightCode(content) {
    if (!content) return "";

    // HTML 특수문자를 먼저 이스케이프 (XSS 방지 및 <, >, & 깨짐 방지)
    const escaped = content
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");

    const keywords =
      "public|private|protected|class|interface|enum|synchronized|static|final|native|abstract|throws|volatile|transient|extends|implements|void|boolean|byte|char|short|int|long|float|double|String|List|Arrays|import|package";

    // 문자열 > 주석 > 숫자 > 키워드 순으로 토큰을 한 번에 찾아 치환한다.
    // (순차적으로 replace를 반복하면 앞서 삽입한 <span class="..."> 안의 따옴표가
    //  다음 replace에서 다시 매칭되어 마크업이 깨지므로, 단일 패스로 처리한다)
    const tokenPattern = new RegExp(
      `("[^"]*")|(//.*$)|(\\b\\d+\\b)|(\\b(?:${keywords})\\b)`,
      "gm",
    );

    return escaped.replace(
      tokenPattern,
      (match, str, comment, num, keyword) => {
        if (str !== undefined) return `<span class="code-string">${str}</span>`;
        if (comment !== undefined)
          return `<span class="code-comment">${comment}</span>`;
        if (num !== undefined) return `<span class="code-number">${num}</span>`;
        if (keyword !== undefined)
          return `<span class="code-keyword">${keyword}</span>`;
        return match;
      },
    );
  }

  // ========================================================================
  // 검색
  // ========================================================================

  openSearchModal() {
    this.searchModal.classList.remove("hidden");
    this.searchInput.focus();
    this.searchInput.value = "";
    this.searchResults.innerHTML = "";
  }

  closeSearchModal() {
    this.searchModal.classList.add("hidden");
    this.searchInput.value = "";
    this.searchResults.innerHTML = "";
  }

  performSearch(query) {
    const lowerQuery = query.toLowerCase();
    const results = [];

    getAllFiles().forEach(({ id, name, file }) => {
      let score = 0;
      const fullText = getFileFullText(id);

      if (name.toLowerCase().includes(lowerQuery)) {
        score += 100; // 파일명 매칭
      }

      if (fullText.toLowerCase().includes(lowerQuery)) {
        score += 10; // 본문 매칭
      }

      if (score > 0) {
        // 본문에서 쿼리 주변 텍스트 추출
        const idx = fullText.toLowerCase().indexOf(lowerQuery);
        let preview = "";
        if (idx !== -1) {
          const start = Math.max(0, idx - 30);
          const end = Math.min(fullText.length, idx + query.length + 30);
          preview = fullText.substring(start, end);
          if (start > 0) preview = "..." + preview;
          if (end < fullText.length) preview = preview + "...";
        }

        results.push({
          id,
          name,
          preview,
          score,
        });
      }
    });

    results.sort((a, b) => b.score - a.score);
    return results.slice(0, 10);
  }

  renderSearchResults(results) {
    this.searchResults.innerHTML = "";

    if (results.length === 0) {
      const empty = document.createElement("div");
      empty.className = "search-result-empty";
      empty.textContent = "검색 결과 없음";
      this.searchResults.appendChild(empty);
      return;
    }

    results.forEach((result, idx) => {
      const item = document.createElement("div");
      item.className = "search-result-item";
      item.dataset.index = idx;

      const file = document.createElement("div");
      file.className = "search-result-file";
      file.textContent = result.name;

      const preview = document.createElement("div");
      preview.className = "search-result-preview";
      preview.textContent = result.preview || "파일";

      item.appendChild(file);
      if (result.preview) item.appendChild(preview);

      item.addEventListener("click", () => {
        this.openFile(result.id);
        this.closeSearchModal();
      });

      this.searchResults.appendChild(item);
    });

    this.highlightSearchResult(0);
  }

  highlightSearchResult(idx) {
    const items = this.searchResults.querySelectorAll(".search-result-item");
    items.forEach((item, i) => {
      item.classList.toggle("highlighted", i === idx);
    });
  }

  // ========================================================================
  // 이력서 다운로드 (박서윤_이력서.doc 파일 다운로드)
  // ========================================================================

  downloadResume() {
    const link = document.createElement("a");
    link.href = "박서윤_이력서.doc";
    link.download = "박서윤_이력서.doc";
    document.body.appendChild(link);
    link.click();
    link.remove();
  }

  // ========================================================================
  // 토스트 알림
  // ========================================================================

  // 클릭 지점(커서) 근처에 바로 눈에 띄는 짧은 토스트를 띄운다 (예: 복사 버튼 피드백)
  showToastNear(message, type = "info", x, y) {
    const toast = document.createElement("div");
    toast.className = `toast toast-cursor ${type}`;
    toast.textContent = message;
    toast.style.left = `${x}px`;
    toast.style.top = `${y}px`;

    document.body.appendChild(toast);

    setTimeout(() => {
      toast.remove();
    }, 1500);
  }

  // ========================================================================
  // 이벤트 리스너
  // ========================================================================

  openMobileSidebar() {
    this.sidebar.classList.add("open");
    this.sidebarOverlay.classList.add("open");
  }

  closeMobileSidebar() {
    this.sidebar.classList.remove("open");
    this.sidebarOverlay.classList.remove("open");
  }

  // PC(넓은 화면)에서는 오프캔버스 오버레이 대신 탐색기 자체를 접고 펼친다
  toggleDesktopSidebar() {
    const collapsed = this.sidebar.classList.toggle("collapsed");
    const label = collapsed ? "탐색기 열기" : "탐색기 닫기";
    this.mobileMenuToggle.title = label;
    this.mobileMenuToggle.setAttribute("aria-label", label);
  }

  attachEventListeners() {
    // 테마 토글
    this.themeToggle.addEventListener("click", () => this.toggleTheme());

    // 검색 모달
    document.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault();
        this.openSearchModal();
      }
    });

    this.searchInput.addEventListener("input", (e) => {
      const query = e.target.value.trim();
      if (query.length > 0) {
        const results = this.performSearch(query);
        this.renderSearchResults(results);
      } else {
        this.searchResults.innerHTML = "";
      }
    });

    this.searchInput.addEventListener("keydown", (e) => {
      const items = this.searchResults.querySelectorAll(".search-result-item");
      const highlighted = this.searchResults.querySelector(
        ".search-result-item.highlighted",
      );
      const currentIdx = highlighted ? parseInt(highlighted.dataset.index) : -1;

      if (e.key === "ArrowDown") {
        e.preventDefault();
        const nextIdx = currentIdx + 1 < items.length ? currentIdx + 1 : 0;
        this.highlightSearchResult(nextIdx);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        const prevIdx = currentIdx - 1 >= 0 ? currentIdx - 1 : items.length - 1;
        this.highlightSearchResult(prevIdx);
      } else if (e.key === "Enter") {
        e.preventDefault();
        if (highlighted) {
          const idx = parseInt(highlighted.dataset.index);
          const results = this.performSearch(this.searchInput.value);
          if (results[idx]) {
            this.openFile(results[idx].id);
            this.closeSearchModal();
          }
        }
      } else if (e.key === "Escape") {
        this.closeSearchModal();
      }
    });

    this.searchModal.addEventListener("click", (e) => {
      if (e.target === this.searchModal) {
        this.closeSearchModal();
      }
    });

    // 타이틀바의 햄버거 버튼: 모바일에서는 오프캔버스 열기, PC에서는 탐색기 접기/펼치기
    this.mobileMenuToggle.addEventListener("click", () => {
      if (window.innerWidth <= 768) {
        this.openMobileSidebar();
      } else {
        this.toggleDesktopSidebar();
      }
    });

    // 사이드바 내부의 ✕ 버튼으로 닫기
    this.sidebarToggle.addEventListener("click", () => {
      this.closeMobileSidebar();
    });

    // 오버레이(배경) 클릭 시 닫기
    this.sidebarOverlay.addEventListener("click", () => {
      this.closeMobileSidebar();
    });

    // 모바일에서 파일 클릭 시 사이드바 닫기
    this.fileTree.addEventListener("click", () => {
      if (window.innerWidth <= 768) {
        this.closeMobileSidebar();
      }
    });

    // Code/Preview 토글 (상태바 클릭)
    this.statusViewMode.addEventListener("click", () => {
      this.viewMode = this.viewMode === "preview" ? "code" : "preview";
      this.renderContent();
    });

    // 키보드 단축키
    document.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === "T") {
        e.preventDefault();
        this.toggleTheme();
      }
    });

    // 창 크기가 바뀌면 프로필 아바타 크기를 리스트 높이에 맞춰 다시 계산
    window.addEventListener("resize", () => {
      this.editorView
        .querySelectorAll(".profile-section")
        .forEach((section) => {
          this.syncProfileAvatarSize(section);
        });
    });
  }
}

// ============================================================================
// 앱 초기화
// ============================================================================

let app;
document.addEventListener("DOMContentLoaded", () => {
  app = new PortfolioApp();
});
