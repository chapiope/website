'use strict';

/**
 * 共通ヘッダーを描画する関数
 */
function renderHeader() {
  const headerTarget = document.getElementById("header");
  if (!headerTarget) return;

  const path = window.location.pathname;
  const is2027 = path.includes('/2027/') || path.includes('2027.html') || path.includes('blog2027');
  const is2026 = path.includes('/2026/') || path.includes('2026.html') || path.includes('blog2026');
  const is2025 = path.includes('/2025/') || path.includes('2025.html');
  const is2024 = path.includes('/2024/') || path.includes('2024.html');
  const isNew = !is2027 && !is2026 && !is2025 && !is2024;

  headerTarget.innerHTML = `
    <header>
        <p class="${isNew ? 'selected' : ''}"><a href="https://chapiope.github.io/website/index.html">N E W</a></p>
        <ul>
          <li class="${is2027 ? 'selected' : ''}"><a href="https://chapiope.github.io/website/2027/2027.html">2027</a></li>
          <li class="${is2026 ? 'selected' : ''}"><a href="https://chapiope.github.io/website/2026/2026.html">2026</a></li>
          <li class="${is2025 ? 'selected' : ''}"><a href="https://chapiope.github.io/website/2025/2025.html">2025</a></li>
          <li class="${is2024 ? 'selected' : ''}"><a href="https://chapiope.github.io/website/2024/2024.html">2024</a></li>
        </ul>
    </header>
  `;
}

/**
 * スクロールフェードインアニメーションの初期化
 */
function initFadeIn() {
  const posts = document.querySelectorAll('.anim:not(.in)');
  if (!posts.length) return;

  if (!('IntersectionObserver' in window)) {
    posts.forEach(el => el.classList.add('in'));
    return;
  }

  const observer = new IntersectionObserver(
    function (entries, obs) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('in');
          obs.unobserve(entry.target);
        }
      });
    },
    {
      root: null,
      rootMargin: '0px 0px -50px 0px',
      threshold: 0.05
    }
  );

  posts.forEach(function (el) {
    observer.observe(el);
  });
}

/**
 * GitHub Issues からの動的投稿ロード
 */
async function loadGitHubIssues() {
  const postsContainer = document.getElementById('posts-container');
  if (!postsContainer) return;

  // --- 設定項目 ---
  const CONFIG = {
    owner: 'chapiope',       // GitHubのユーザー名（アカウント名）
    repo: 'website',         // リポジトリ名
    perPage: 10,             // 1ページあたりに表示する投稿件数
  };

  const url = `https://api.github.com/repos/${CONFIG.owner}/${CONFIG.repo}/issues?creator=${CONFIG.owner}&state=open&sort=created&direction=desc&per_page=${CONFIG.perPage}`;

  try {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    const issues = await response.json();

    // ローディング表示をクリア
    postsContainer.innerHTML = '';

    if (issues.length === 0) {
      postsContainer.innerHTML = '<div style="text-align: center; padding: 40px; color: #888; font-size: 15px;">投稿がまだありません。</div>';
      return;
    }

    issues.forEach(issue => {
      // 1. タイトルのパース
      const titleText = issue.title || '';
      let displayTitle = titleText;
      let subtitle = '';
      
      const subtitleMatch = titleText.match(/(.+?)[（(](.+?)[）)]$/);
      if (subtitleMatch) {
        displayTitle = subtitleMatch[1];
        subtitle = `<span>(${subtitleMatch[2]})</span>`;
      }

      // 2. 本文（Markdown）のパースと各種メディア・リンクの抽出
      const body = issue.body || '';
      const imgMatch = body.match(/!\[.*?\]\((.*?)\)/);
      const imageUrl = imgMatch ? imgMatch[1] : null;

      const iframeMatch = body.match(/<iframe.*?src=["'](.*?)["'].*?>.*?<\/iframe>/i);
      const iframeUrl = iframeMatch ? iframeMatch[1] : null;

      // 画像とiframeを本文から除去
      let text = body
        .replace(/!\[.*?\]\(.*?\)/g, '')
        .replace(/<iframe.*?<\/iframe>/gi, '')
        .trim();

      // リンクの二重置換・タグ破壊を防ぐためのプレースホルダー方式
      const linkList = [];

      // [リンク文字](URL) を一時トークンに退避
      text = text.replace(/\[(.*?)\]\((https?:\/\/[^\s)]+)\)/g, function (match, label, url) {
        const placeholder = `___LINK_TOKEN_${linkList.length}___`;
        linkList.push(`<a href="${url}" target="_blank" rel="noopener noreferrer">${label}</a>`);
        return placeholder;
      });

      // 単独で書かれたURLを一時トークンに退避
      text = text.replace(/(https?:\/\/[^\s<]+)/g, function (match, url) {
        const placeholder = `___LINK_TOKEN_${linkList.length}___`;
        linkList.push(`<a href="${url}" target="_blank" rel="noopener noreferrer">${url}</a>`);
        return placeholder;
      });

      // Markdownの装飾記号を除去
      text = text.replace(/[*_#`|>]/g, '');

      // 改行を <br> に変換
      text = text.replace(/\n/g, '<br>');

      // 一時トークンを安全な <a> タグに復元
      linkList.forEach((linkHtml, index) => {
        text = text.replace(`___LINK_TOKEN_${index}___`, linkHtml);
      });

      // 3. 日付の整形
      const createdAt = new Date(issue.created_at);
      const year = createdAt.getFullYear();
      const month = String(createdAt.getMonth() + 1).padStart(2, '0');
      const day = String(createdAt.getDate()).padStart(2, '0');
      const formattedDate = `${year}/${month}/${day}`;

      // 4. 投稿HTML要素の作成
      const article = document.createElement('div');
      article.className = 'post post-out anim';

      let mediaHtml = '';
      if (iframeUrl) {
        mediaHtml = `
          <iframe
            src="${iframeUrl}"
            width="100%"
            height="640px"
            title="動画"
          ></iframe>
        `;
      } else if (imageUrl) {
        mediaHtml = `<img src="${imageUrl}" width="100%" alt="サムネイル" />`;
      }

      article.innerHTML = `
        <h1>${displayTitle}${subtitle}</h1>
        ${mediaHtml}
        <p>${text || '本文はありません。'}</p>
        <p class="date">${formattedDate}</p>
      `;

      postsContainer.appendChild(article);
    });

    // 動的に作成された要素に対してフェードインアニメーションを適用
    initFadeIn();

  } catch (error) {
    console.error('Error fetching posts:', error);
    postsContainer.innerHTML = '<div style="text-align: center; padding: 40px; color: red; font-size: 15px;">投稿の読み込みに失敗しました。</div>';
  }
}

/**
 * モーダル機能のセットアップ
 */
function initModal() {
  function setupModal(btnSelector, modalSelector, closeBtnSelector, overlay) {
    const btn      = document.querySelector(btnSelector);
    const modal    = document.querySelector(modalSelector);
    const closeBtn = document.querySelector(closeBtnSelector);

    if (!btn || !modal || !closeBtn || !overlay) return;

    btn.addEventListener('click', function (e) {
      e.preventDefault();
      modal.classList.add('active');
      overlay.classList.add('active');
    });

    closeBtn.addEventListener('click', function () {
      modal.classList.remove('active');
      overlay.classList.remove('active');
    });

    overlay.addEventListener('click', function () {
      modal.classList.remove('active');
      overlay.classList.remove('active');
    });
  }

  const overlay = document.querySelector('.overlay');
  setupModal('.btn-1', '.modal-1', '.close-1', overlay);
  setupModal('.btn-2', '.modal-2', '.close-2', overlay);
}

/**
 * ページ初期化処理
 */
function init() {
  renderHeader();
  initFadeIn();
  loadGitHubIssues();
  initModal();
}

// HTML読み込み状態に応じた安全な実行制御
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}