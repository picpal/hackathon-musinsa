import type { MeasurementPoint, Product } from "@/lib/types";

/**
 * 상품 실측 표. 무신사 원본에도 있는 섹션이다.
 * ⚠️ 이 수치는 합성이다 (`product._source.measurements === "synthetic"`) — CLAUDE.md §데이터 경계.
 */
export default function SizeTable({
  product,
  points,
}: {
  product: Product;
  points: MeasurementPoint[];
}) {
  return (
    <section className="border-t border-ms-line pt-10">
      <h2 className="text-[18px] font-bold">사이즈 정보</h2>
      <p className="mt-1 text-[11px] text-ms-gray-500">
        단위 {product.measurementUnit} · 단면 기준 · 측정 위치에 따라 오차가 있을 수 있어요
      </p>

      <div className="no-scrollbar mt-3 overflow-x-auto">
        <table className="w-full min-w-max border-collapse text-[12px]">
          <thead>
            <tr className="bg-ms-gray-100">
              <th className="whitespace-nowrap px-2 py-2 text-left font-bold">사이즈</th>
              {points.map((p) => (
                <th key={p.key} className="whitespace-nowrap px-2 py-2 text-right font-bold">
                  {p.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {product.sizes.map((size) => (
              <tr key={size} className="border-b border-ms-line">
                <td className="whitespace-nowrap px-2 py-2 font-bold">{size}</td>
                {points.map((p) => (
                  <td
                    key={p.key}
                    className="whitespace-nowrap px-2 py-2 text-right text-ms-gray-900"
                  >
                    {product.measurements[size]?.[p.key] ?? "-"}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {product.stretch.value && (
        <div className="mt-3 flex items-center gap-2 rounded-md bg-ms-gray-100 px-3 py-2">
          <span className="text-[11px] text-ms-gray-700">신축성</span>
          <span className="text-[12px] font-bold">{product.stretch.value}</span>
          <span className="text-[10px] text-ms-gray-500">구매자 설문 기준</span>
        </div>
      )}
    </section>
  );
}
