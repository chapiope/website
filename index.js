'use strict';

function renderHeader() {
  const headerTarget = document.getElementById("header");
  if (!headerTarget) return;

  headerTarget.innerHTML = `
    <header>
        <p class="selected"><a href="https://chapiope.github.io/website/index.html">N E W</a></p>
        <ul>
          <li><a href="https://chapiope.github.io/website/2026/2026.html">2026</a></li>
          <li><a href="https://chapiope.github.io/website/2025/2025.html">2025</a></li>
          <li><a href="https://chapiope.github.io/website/2024/2024.html">2024</a></li>
        </ul>
    </header>
  `;
}

document.addEventListener("DOMContentLoaded", () => {
  renderHeader();

  // ===== フェードイン関数の共有化 =====
  let initFadeIn = function () {
    const posts = document.querySelectorAll('.anim');
    if (!posts.length) return;
  
    const observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add('in');
          }
        });
      },
      {
        root: null,
        rootMargin: '0px 0px -100px 0px',
        threshold: 0.1
      }
    );
  
    posts.forEach(function (el) {
      observer.observe(el);
    });
  };
  
  // 過去の静的HTMLページのため、ロード完了を待たずに即時実行します（asyncスクリプト対策）
  initFadeIn();
  
  
  // ===== GitHub Issues からの動的投稿ロード (2027年版) =====
  // ロードタイミングの競合（すでにDOMContentLoadedが終わっているケース）を防ぐため、
  // 関数化して状態チェック（ReadyState）を行って実行します
  const loadGitHubIssues = async function () {
    const postsContainer = document.getElementById('posts-container');
    if (!postsContainer) return;
  
    // --- 設定項目（ユーザーのGitHub環境に合わせて変更してください） ---
    const CONFIG = {
      owner: 'chapiope',       // GitHubのユーザー名（アカウント名）
      repo: 'website',            // リポジトリ名
      perPage: 10,            // 1ページあたりに表示する投稿件数
    };
  
    // APIのURL。管理者の投稿のみを抽出するため creator に CONFIG.owner を指定します。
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
        const titleText = issue.title;
        let displayTitle = titleText;
        let subtitle = '';
        
        const subtitleMatch = titleText.match(/(.+?)[（(](.+?)[）)]$/);
        if (subtitleMatch) {
          displayTitle = subtitleMatch[1];
          subtitle = `<span>(${subtitleMatch[2]})</span>`;
        }
  
        // 2. 本文（Markdown）のパースと各種メディアの抽出
        const body = issue.body || '';
        const imgMatch = body.match(/!\[.*?\]\((.*?)\)/);
        const imageUrl = imgMatch ? imgMatch[1] : null;
  
        const iframeMatch = body.match(/<iframe.*?src=["'](.*?)["'].*?>.*?<\/iframe>/i);
        const iframeUrl = iframeMatch ? iframeMatch[1] : null;
  
        let plainText = body
          .replace(/!\[.*?\]\(.*?\)/g, '')
          .replace(/<iframe.*?<\/iframe>/gi, '')
          .replace(/\[(.*?)\]\((.*?)\)/g, '$1')
          .replace(/[*_#`\-|>]/g, '')
          .trim();
  
        if (plainText.length > 150) {
          plainText = plainText.substring(0, 150) + '...';
        }
  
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
          <p>${plainText || '本文はありません。'}</p>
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
  };
  
  // --- ロード制御：すでにHTMLパースが終わっている場合は即実行、まだならイベントを待つ ---
  if (document.readyState !== 'loading') {
    loadGitHubIssues();
  } else {
    document.addEventListener('DOMContentLoaded', loadGitHubIssues);
  }
  
  
  // ===== モーダル（このページに存在する場合のみ動作） =====
  (function () {
    /**
     * モーダルをセットアップする
     * @param {string} btnSelector    - 開くボタンのセレクタ
     * @param {string} modalSelector  - モーダル本体 of selectors
     * @param {string} closeBtnSelector - 閉じるボタンのセレクタ
     * @param {Element} overlay       - オーバーレイ要素
     */
    function setupModal(btnSelector, modalSelector, closeBtnSelector, overlay) {
      var btn      = document.querySelector(btnSelector);
      var modal    = document.querySelector(modalSelector);
      var closeBtn = document.querySelector(closeBtnSelector);
  
      // 要素が存在しないページでは何もしない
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
  
    var overlay = document.querySelector('.overlay');
  
    setupModal('.btn-1', '.modal-1', '.close-1', overlay);
    setupModal('.btn-2', '.modal-2', '.close-2', overlay);
  })();

});
