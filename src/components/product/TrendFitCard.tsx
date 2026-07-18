import type { Trend } from "@/lib/trend";

/**
 * PRD §7.4 트렌드핏 카드 — 매칭 근거가 있을 때만 page.tsx가 렌더한다.
 * 문구는 전부 템플릿: LLM·과장("급상승"·"많이 노출") 없음.
 */
export default function TrendFitCard({
  trend,
  matchedOn,
}: {
  trend: Trend;
  matchedOn: string[];
}) {
  const spans = [...new Set(trend.evidence.map((e) => e.evidence_span))].slice(0, 2);
  return (
    <div className="mt-3 rounded-[6px] border border-ms-line bg-ms-gray-100 px-4 py-3">
      <p className="text-[12px] font-bold text-ms-gray-700">
        지금 떠오르는 <span className="text-ms-black">{trend.name}</span>
      </p>
      <p className="mt-1 text-[12px] leading-[1.6] text-ms-gray-500">
        독립 작성자 {trend.signals.independent_authors}명 · 콘텐츠{" "}
        {trend.signals.content_count}건 · 출처 {trend.signals.source_count}곳에서{" "}
        {spans.map((s) => `"${s}"`).join(", ")} 같은 표현이 확인됐어요.
      </p>
      <p className="mt-1 text-[12px] text-ms-gray-700">
        이 상품은 {matchedOn.join(" · ")}(이)가 이 흐름과 잘 맞아요.
      </p>
    </div>
  );
}
