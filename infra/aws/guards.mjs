export const region = "ap-south-1";
export const actions = ["init","stage","open","promote","rollback","close"];
export class ReleaseError extends Error {}
export function guard(condition, message) {
  if (!condition) throw new ReleaseError(message);
}
export function checkAccess(arn, account, env, action, approval) {
  guard(/^arn:aws:(iam|sts)::\d{12}:(user|assumed-role|federated-user)\//.test(arn),
    "Only a verified non-root AWS user or role is allowed.");
  if (action === "check") return;
  guard(/^\d{12}$/.test(account) && account === env.TEESTA_AWS_ACCOUNT && arn.split(":")[4] === account,
    "Account mismatch. Set TEESTA_AWS_ACCOUNT locally.");
  guard(actions.includes(action) && approval === "--approved-" + action,
    "Missing approval for this operation.");
}
export function validateName(id) {
  guard(/^[a-f0-9]{10}$/.test(id), "Select a dedicated 10-hex-character TEESTA_ID.");
  return "teesta-tgoi-" + id;
}
export function validateVersion(n) {
  guard(/^[1-9][0-9]*$/.test(n), "Use a published numeric version.");
  return n;
}
export function checkOrigin(url) {
  guard(/^https:\/\/[a-z0-9]+\.lambda-url\.ap-south-1\.on\.aws\/$/.test(url),
    "Unexpected function URL.");
  return url;
}
export function validateProbe(bytes) {
  const i = bytes.indexOf(Buffer.alloc(8));
  guard(i>0, "Missing streaming response metadata.");
  const meta = JSON.parse(bytes.subarray(0,i));
  guard(meta.statusCode===200 && JSON.parse(bytes.subarray(i+8)).status==="ok",
    "Candidate database health check failed.");
}

export async function cutover({previous,candidate,move,grant,revoke,smoke}) {
  const updated=await move(candidate,previous.RevisionId);
  try {
    if(grant) await grant();
    await smoke();
  } catch {
    // An incomplete permission change should not prevent an alias rollback.
    const recovery=await Promise.allSettled([
      move(previous.FunctionVersion,updated.RevisionId),
      ...(grant ? [revoke()] : [])
    ]);
    guard(recovery.every(item=>item.status==="fulfilled"),
      "Automatic recovery incomplete. Check the alias and URL permissions immediately.");
    throw new ReleaseError("Public checks failed. Previous alias restored and any new grants removed.");
  }
}
