export const metadata={title:'Photo2Mesh',description:'Upload photos -> 3D mesh'};
export default function RootLayout({children}:{children:React.ReactNode}){
  return(<html lang="ko"><body className="min-h-screen bg-gray-50 text-gray-900">
    <div className="max-w-5xl mx-auto p-6">
      <h1 className="text-2xl font-bold mb-2">Photo2Mesh</h1>
      <p className="mb-6 text-sm text-gray-600">3장 이상의 사진으로 3D 메쉬 생성 & 웹 미리보기</p>
      {children}
      <footer className="mt-10 text-xs text-gray-500">COLMAP + OpenMVS 파이프라인</footer>
    </div></body></html>);
}