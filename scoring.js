/**
 * scoring.js -- pure Threat Index scoring rules (R1-R4).
 *
 * No DOM or chrome.* access, so it can be unit-tested under Node.
 * Loaded before content.js as a content script (exposes `CyberOpsScoring`)
 * and importable via require() in tests.
 */
/* global module */
(function (root) {
  const MAX_SCORE = 100;

  const URGENCY_PHRASES = [
    'verify your identity', 'account locked', 'unauthorized login',
    'immediate action required', 'security alert', 'urgent',
    'your account will be suspended', 'click here to confirm',
    'unusual activity', 'limited time', 'act now',
  ];

  /** R1: password field on a non-HTTPS page (+40, once per page). */
  function scoreInsecurePassword(hasPasswordField, protocol) {
    if (hasPasswordField && protocol !== 'https:') {
      return { score: 40, threats: ['Insecure password field (HTTP, not HTTPS)'] };
    }
    return { score: 0, threats: [] };
  }

  /**
   * R2: form submitting to a cross-origin host (+50 per form).
   * @param {string[]} actions form action URLs (absolute, as in form.action)
   * @returns {{score:number, threats:string[], flagged:number[]}} flagged = indexes into actions
   */
  function scoreCrossOriginForms(actions, hostname) {
    const result = { score: 0, threats: [], flagged: [] };
    actions.forEach((action, i) => {
      action = action || '';
      if (action.includes('://') && !action.includes(hostname)) {
        try {
          const dest = new URL(action).hostname;
          result.threats.push('Cross-origin form: sends data to ' + dest);
          result.score += 50;
          result.flagged.push(i);
        } catch (_) { /* invalid URL -- skip */ }
      }
    });
    return result;
  }

  /** R3: social-engineering phrases in page text (+20 per phrase). */
  function scorePhrases(pageText) {
    const text = (pageText || '').toLowerCase();
    const result = { score: 0, threats: [] };
    URGENCY_PHRASES.forEach((phrase) => {
      if (text.includes(phrase)) {
        result.threats.push('Social engineering phrase: "' + phrase + '"');
        result.score += 20;
      }
    });
    return result;
  }

  /**
   * R4: misleading link (+30 per link).
   * @param {{text:string, href:string}[]} links
   * @returns {{score:number, threats:string[], flagged:number[]}} flagged = indexes into links
   */
  function scoreMisleadingLinks(links) {
    const result = { score: 0, threats: [], flagged: [] };
    links.forEach((link, i) => {
      try {
        const href = new URL(link.href);
        const visible = (link.text || '').trim().toLowerCase();
        if (
          visible.includes('.') && visible.length > 4 &&
          !href.hostname.includes(visible.replace(/^(https?:\/\/|www\.)/, '').split('/')[0])
        ) {
          result.threats.push('Misleading link: shows "' + visible.slice(0, 40) + '" but goes to ' + href.hostname);
          result.score += 30;
          result.flagged.push(i);
        }
      } catch (_) { /* invalid href -- skip */ }
    });
    return result;
  }

  /**
   * Combine all rules.
   * @param {{hasPasswordField:boolean, protocol:string, hostname:string,
   *          formActions:string[], pageText:string, links:{text:string,href:string}[]}} page
   */
  function scorePage(page) {
    const r1 = scoreInsecurePassword(page.hasPasswordField, page.protocol);
    const r2 = scoreCrossOriginForms(page.formActions || [], page.hostname);
    const r3 = scorePhrases(page.pageText);
    const r4 = scoreMisleadingLinks(page.links || []);
    const total = r1.score + r2.score + r3.score + r4.score;
    return {
      score: Math.min(total, MAX_SCORE),
      threats: [].concat(r1.threats, r2.threats, r3.threats, r4.threats),
      flaggedForms: r2.flagged,
      flaggedLinks: r4.flagged,
    };
  }

  /** Map a score to the severity label used by the UI (matches popup thresholds). */
  function severity(score) {
    if (score >= 70) return 'critical';
    if (score > 30) return 'moderate';
    return 'clean';
  }

  const api = {
    MAX_SCORE, URGENCY_PHRASES, severity,
    scoreInsecurePassword, scoreCrossOriginForms, scorePhrases, scoreMisleadingLinks, scorePage,
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.CyberOpsScoring = api;
})(typeof self !== 'undefined' ? self : this);
