import fs from 'node:fs';
import path from 'node:path';
import DCRuntime from '@/components/DCRuntime';

export const metadata = {
  title: 'Product — Astrello | Care Compass',
  description:
    'Care management, reimagined. Care Compass gives value-based care teams a network command center — see your whole population, surface the patients who matter, and act without leaving the chart.',
};

function getHtml() {
  return fs.readFileSync(path.join(process.cwd(), 'app', '_content', 'product.html'), 'utf8');
}

export default function ProductPage() {
  return (
    <>
      <div id="page-product" dangerouslySetInnerHTML={{ __html: getHtml() }} />
      <DCRuntime name="product" />
    </>
  );
}
