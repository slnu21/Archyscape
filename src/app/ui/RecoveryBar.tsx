import { baseName } from "../core/filename";
import { formatWhen } from "../core/session";
import { acceptRecovery, dismissRecovery, useSession } from "./session";

/** 지난번에 저장하지 않고 끝난 작업이 있으면 위쪽에 복구 제안 */
export function RecoveryBar() {
  const offer = useSession((s) => s.offer);
  if (!offer) return null;
  return (
    <div id="recovery" role="alert">
      <span>
        저장하지 않은 작업이 남아 있어요 — <b>{offer.doc.title}</b>
        <span className="meta">
          {" "}
          · {offer.filePath ? baseName(offer.filePath) : "저장한 적 없는 문서"} · {formatWhen(offer.at)}
        </span>
      </span>
      <button className="btn primary" id="recAccept" onClick={() => void acceptRecovery()}>
        복구
      </button>
      <button className="btn" id="recDismiss" title="복구본을 지웁니다" onClick={() => void dismissRecovery()}>
        버리기
      </button>
    </div>
  );
}
