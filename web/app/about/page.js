import fs from 'node:fs';
import path from 'node:path';
import DCRuntime from '@/components/DCRuntime';

export const metadata = {
  title: 'About — Astrello | Care Compass',
  description:
    'Astrello builds Care Compass, the AI population health platform that closes the gap between insight and action for value-based care organizations.',
};

function getHtml() {
  return fs.readFileSync(path.join(process.cwd(), 'app', '_content', 'about.html'), 'utf8');
}

export default function AboutPage() {
  return (
    <>
      <div id="page-about" dangerouslySetInnerHTML={{ __html: getHtml() }} />
      <DCRuntime name="about" />
    </>
  );
}
