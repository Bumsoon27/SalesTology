import { NextResponse } from "next/server";
import { publicSupabaseEnv } from "@/shared/supabase/env";

// 배포 확인용: Supabase 연결·키 유효성, 어느 환경·커밋이 떠 있는지 보여준다.
// 정상 여부는 auth health 로만 판단한다 — 비로그인(anon)은 RLS·권한으로 모든 테이블이 막혀 있는 게 정상이다.
export async function GET() {
  let supabase: "connected" | "error" = "error";
  let db: "reached" | "error" = "error";
  try {
    const { url, key } = publicSupabaseEnv();
    const headers = { apikey: key };
    const [auth, rest] = await Promise.all([
      fetch(`${url}/auth/v1/health`, { headers, cache: "no-store" }),
      // 깨우기(keepalive) 용: 실제 DB 까지 한 번 질의한다. RLS 로 빈 결과·권한 거부가 와도 DB 는 다녀온 것이다.
      // 무료 플랜은 7일 동안 활동이 없으면 일시정지되므로 .github/workflows/keepalive.yml 이 주기적으로 부른다.
      fetch(`${url}/rest/v1/teams?select=id&limit=1`, { headers, cache: "no-store" }).catch(() => null),
    ]);
    if (auth.ok) supabase = "connected";
    if (rest && rest.status < 500) db = "reached";
  } catch {
    // 환경변수 누락 또는 네트워크 오류
  }

  return NextResponse.json(
    {
      ok: supabase === "connected",
      supabase,
      db,
      env: process.env.VERCEL_ENV ?? "local",
      commit: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? null,
      branch: process.env.VERCEL_GIT_COMMIT_REF ?? null,
    },
    { status: supabase === "connected" ? 200 : 503 },
  );
}
