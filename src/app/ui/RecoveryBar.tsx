import { baseName } from "../core/filename";
import { formatWhen } from "../core/session";
import { tr } from "../i18n";
import { acceptRecovery, dismissRecovery, useSession } from "./session";

/** 지난번에 저장하지 않고 끝난 작업이 있으면 위쪽에 복구 제안 */
export function RecoveryBar() {
  const offer = useSession((s) => s.offer);
  if (!offer) return null;
  const t = tr().recovery;
  return (
    <div id="recovery" role="alert">
      <span>
        {t.left} <b>{offer.doc.title}</b>
        <span className="meta">
          {" "}
          · {offer.filePath ? baseName(offer.filePath) : t.neverSaved} · {formatWhen(offer.at)}
        </span>
      </span>
      <button className="btn primary" id="recAccept" onClick={() => void acceptRecovery()}>
        {t.restore}
      </button>
      <button className="btn" id="recDismiss" title={t.discardTip} aria-label={t.discardTip} onClick={() => void dismissRecovery()}>
        {t.discard}
      </button>
    </div>
  );
}
