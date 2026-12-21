// -- renderer_changelog.js --------------------------------------------
// copyright = 'Copyright © 2026- @x-builder, Japan';
// email     = 'x-builder@gmail.com';
// appName   = 'xSearch -プレイリスト検索-';
// version   = 'Ver3.02.0';
// ---------------------------------------------------------------------
async function setupChangelogLoad() {
    const response = await fetch('index_changelog.html');
    if (response.ok) {
        const htmlText = await response.text();
        const tempDiv = document.createElement('div');
        tempDiv.innerHTML = htmlText;

        const appConfig = tempDiv.querySelector('#appConfig');
        const appConfigContainer = document.getElementById('appConfigContainer');
        if (appConfig && appConfigContainer) {
            appConfigContainer.appendChild(appConfig);
        }

        const changelogList = tempDiv.querySelector('.changelog-list');
        const changelogContent = document.getElementById('changelogContent');
        if (changelogList && changelogContent) {
            changelogContent.appendChild(changelogList);
        }

        applyAppConfig(appConfig);
    }

    registerVerTitleClick();
    registerChangelogCloseBtnClick();
}

function applyAppConfig(appConfig) {
    if (!appConfig) return;

    const appName = appConfig.dataset.appName || '';
    const version = appConfig.dataset.version || '';
    const appTitle = document.querySelector('.app-title');
    const verTitle = document.querySelector('.ver-title');
    const helpTitle = document.querySelector('.help-container h1');
    const changelogTitle = document.querySelector('.changelog-container h1');
    const copyrightText = document.querySelector('.copyright-text');
    const emailText = document.querySelector('.email-text');

    if (appTitle) {
        appTitle.innerHTML = `
            <img src="xSearch.ico" alt="xSearch Icon" class="title-icon">
            ${appName}
        `;
    }
    if (verTitle) verTitle.textContent = version;
    if (helpTitle) helpTitle.textContent = `${appName} ${version} ヘルプ`;
    if (changelogTitle) changelogTitle.textContent = `${appName} ${version} 修正履歴`;
    if (copyrightText) copyrightText.textContent = appConfig.dataset.copyright || '';
    if (emailText) emailText.textContent = appConfig.dataset.email || '';
}

function registerVerTitleClick() {
    const verTitle = document.querySelector('.ver-title');
    verTitle?.addEventListener('click', () => {
        const mainContainer = document.querySelector('.main-container');
        const changelogContainer = document.querySelector('.changelog-container');
        const helpContainer = document.querySelector('.help-container');
        if (mainContainer) mainContainer.style.display = 'none';
        if (helpContainer) helpContainer.style.display = 'none';
        if (changelogContainer) changelogContainer.style.display = 'flex';
    });
}

function registerChangelogCloseBtnClick() {
    const changelogCloseBtn = document.getElementById('changelogCloseBtn');
    changelogCloseBtn?.addEventListener('click', () => {
        const mainContainer = document.querySelector('.main-container');
        const changelogContainer = document.querySelector('.changelog-container');
        if (mainContainer) mainContainer.style.display = 'flex';
        if (changelogContainer) changelogContainer.style.display = 'none';
    });
}
