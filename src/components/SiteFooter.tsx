/** 데스크탑엔 하단 네비가 없다. 자리를 채우는 최소 푸터. */
export default function SiteFooter() {
  return (
    <footer className="mt-20 border-t border-ms-line bg-ms-gray-100">
      <div className="ms-container flex items-start justify-between py-10">
        <div>
          <p className="text-[18px] font-extrabold tracking-tight">MUSINSA</p>
          <p className="mt-3 text-[12px] leading-[1.7] text-ms-gray-500">
            무신사 해커톤 2026 · 퍼스널핏 데모
            <br />
            실제 서비스가 아닙니다. 상품·리뷰·스냅은 무신사 데이터, 실측과 체형은 합성입니다.
          </p>
        </div>
        <div className="flex gap-14 text-[12px]">
          <div>
            <p className="font-bold">고객센터</p>
            <p className="mt-2 text-ms-gray-500">1:1 문의하기</p>
            <p className="mt-1 text-ms-gray-500">자주 묻는 질문</p>
          </div>
          <div>
            <p className="font-bold">이용안내</p>
            <p className="mt-2 text-ms-gray-500">배송정책</p>
            <p className="mt-1 text-ms-gray-500">교환/반품</p>
          </div>
        </div>
      </div>
    </footer>
  );
}
