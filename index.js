'use strict';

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

// 初回呼び出し（静的HTMLページなどでDOMContentLoaded時にアニメーションを適用するため）
document.addEventListener('DOMContentLoaded', initFadeIn);


// ===== GitHub Issues からの動的投稿ロード (2027年版) =====
// スマホや低速回線でのDOMパース未完了エラー（null）を防ぐため、必ずDOMContentLoaded後に実行します
document.addEventListener('DOMContentLoaded', async function () {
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
      // 例：「忘れるための手続き（それと映画と）」というタイトルから（サブタイトル）を分ける
      const titleText = issue.title;
      let displayTitle = titleText;
      let subtitle = '';
      
      const subtitleMatch = titleText.match(/(.+?)[（(](.+?)[）)]$/);
      if (subtitleMatch) {
        displayTitle = subtitleMatch[1];
        subtitle = `<span>(${subtitleMatch[2]})</span>`; // 全角カッコから半角カッコに変更（元のデザインに統一）
      }

      // 2. 本文（Markdown）のパースと各種メディアの抽出
      const body = issue.body || '';
      
      // 画像 (Markdown 形式: `![alt](url)`) を抽出
      const imgMatch = body.match(/!\[.*?\]\((.*?)\)/);
      const imageUrl = imgMatch ? imgMatch[1] : null;

      // iframe (YouTube や Google Drive動画など) の埋め込みを抽出
      const iframeMatch = body.match(/<iframe.*?src=["'](.*?)["'].*?>.*?<\/iframe>/i);
      const iframeUrl = iframeMatch ? iframeMatch[1] : null;

      // 本文から画像記法、iframeタグなどを除外して、綺麗なプレーンテキストを抽出する
      let plainText = body
        .replace(/!\[.*?\]\(.*?\)/g, '')                         // 画像マークダウンの削除
        .replace(/<iframe.*?<\/iframe>/gi, '')                     // iframeタグの削除
        .replace(/\[(.*?)\]\((.*?)\)/g, '$1')                      // リンクをプレーンテキストに
        .replace(/[*_#`\-|>]/g, '')                               // 簡易マークダウン記号の削除
        .trim();

      // 本文の冒頭150文字を抜粋
      if (plainText.length > 150) {
        plainText = plainText.substring(0, 150) + '...';
      }

      // 3. リンク先 (続きを読む) の設定
      // 本文に [続きを読む](url) などのリンクがあればそれを最優先で使用し、
      // なければ GitHub Issue 自体のWebページ(issue.html_url)にリンクします
      const readMoreMatch = body.match(/\[続きを読む\]\((.*?)\)/i);
      const readMoreUrl = readMoreMatch ? readMoreMatch[1] : issue.html_url;
      const isExternalLink = readMoreUrl === issue.html_url;

      // 4. 日付の整形
      const createdAt = new Date(issue.created_at);
      const year = createdAt.getFullYear();
      const month = String(createdAt.getMonth() + 1).padStart(2, '0');
      const day = String(createdAt.getDate()).padStart(2, '0');
      const formattedDate = `${year}/${month}/${day}`;

      // 5. 投稿HTML要素（元のスタイル崩れのない構造）の作成
      const article = document.createElement('div');
      article.className = 'post post-out anim';

      let mediaHtml = '';
      if (iframeUrl) {
        // iframe動画がある場合
        mediaHtml = `
          <iframe
            src="${iframeUrl}"
            width="100%"
            height="640px"
            title="動画"
          ></iframe>
        `;
      } else if (imageUrl) {
        // 画像がある場合
        mediaHtml = `
          <a href="${readMoreUrl}" ${isExternalLink ? 'target="_blank"' : ''}>
            <img src="${imageUrl}" width="100%" alt="サムネイル" />
          </a>
        `;
      }

      // 本文の末尾に「続きを読む」を挿入
      const readMoreLinkHtml = `<a href="${readMoreUrl}" ${isExternalLink ? 'target="_blank"' : ''}> 続きを読む</a>`;

      article.innerHTML = `
        <h1>${displayTitle}${subtitle}</h1>
        ${mediaHtml}
        <p>${plainText || '本文はありません。'}${readMoreLinkHtml}</p>
        <p class="date">vol.${issue.number} ${formattedDate}</p>
      `;

      postsContainer.appendChild(article);
    });

    // 動的に作成された要素に対してフェードインアニメーションを適用
    initFadeIn();

  } catch (error) {
    console.error('Error fetching posts:', error);
    postsContainer.innerHTML = '<div style="text-align: center; padding: 40px; color: red; font-size: 15px;">投稿の読み込みに失敗しました。</div>';
  }
});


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
