import Foundation
import PDFKit

let args = CommandLine.arguments
guard args.count >= 3 else {
    FileHandle.standardError.write("uso: extract_pdf.swift <pdf> <salida.json>\n".data(using: .utf8)!)
    exit(1)
}
guard let doc = PDFDocument(url: URL(fileURLWithPath: args[1])) else {
    FileHandle.standardError.write("no se pudo abrir el PDF\n".data(using: .utf8)!)
    exit(1)
}
var pages: [[String: Any]] = []
for i in 0..<doc.pageCount {
    let text = doc.page(at: i)?.string ?? ""
    pages.append(["page": i + 1, "text": text])
}
let data = try JSONSerialization.data(withJSONObject: pages, options: [])
try data.write(to: URL(fileURLWithPath: args[2]))
print("paginas: \(doc.pageCount)")
