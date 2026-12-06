/**
 * The kit gallery: every export of window.SubtleFormsExtend.ui in each state,
 * one section per component. A hidden admin page (admin.php?page=subtleforms-kit,
 * SCRIPT_DEBUG or SUBTLEFORMS_KIT_GALLERY) and the page the screenshot baselines
 * of tests/browser/kit-gallery.spec.js photograph. Lazy loaded.
 */
import { SECTIONS } from './sections';
import './gallery.scss';

export default function KitGallery() {
  return (
    <div className='sf-gallery'>
      <h1>Kit gallery</h1>
      {Object.entries(SECTIONS).map(([name, Section]) => (
        <section key={name} id={`gallery-${name}`} className='sf-gallery__section' data-section={name}>
          <h2>{name}</h2>
          <div className='sf-gallery__states'>
            <Section />
          </div>
        </section>
      ))}
    </div>
  );
}
