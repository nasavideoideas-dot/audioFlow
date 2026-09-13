import { Link } from './router';
import { SiteLayout, Section, Panel } from './SiteLayout';
import { SITE_NAME, TERMS_LAST_UPDATED } from '../config/siteConfig';

export function TermsPage() {
  return (
    <SiteLayout
      title="Terms of Service"
      description="The terms governing your use of AudioFlow, a browser-based audio-reactive motion design tool."
      heading="Terms of Service"
      intro={`Last updated: ${TERMS_LAST_UPDATED}`}
    >
      <Panel className="mb-12 border-sky-500/25 bg-sky-950/20">
        <p className="text-[13px] text-neutral-300 leading-relaxed">
          <strong className="text-white">In short:</strong> {SITE_NAME} runs in your browser. Your
          audio is never uploaded to us and your projects are stored locally on your own device.
          You keep all rights to the music you bring and the videos you export. The tool is
          provided as-is, and you are responsible for having the rights to the audio you use.
        </p>
        <p className="mt-3 text-[12px] text-neutral-500 leading-relaxed">
          This summary is for convenience only — the full terms below are what apply.
        </p>
      </Panel>

      <Section title="1. Acceptance of these terms">
        <p>
          By accessing or using {SITE_NAME} (the "Service"), you agree to these Terms of Service.
          If you do not agree, please do not use the Service.
        </p>
      </Section>

      <Section title="2. What the Service is">
        <p>
          {SITE_NAME} is a browser-based motion design tool that analyses audio you provide and
          renders audio-reactive visuals, which you can export as a video file. All audio analysis,
          rendering and video encoding happen locally in your browser.
        </p>
      </Section>

      <Section title="3. Your content and your rights">
        <p>
          You retain all ownership of the audio files you load and of any video you export. We
          claim no licence over them.
        </p>
        <p>
          Because processing happens on your device, your audio files are not transmitted to us
          and we never receive, store or have access to them.
        </p>
        <p>
          <strong className="text-neutral-300">You are responsible for the rights to the audio
          you use.</strong> You must own the audio or have permission to use it, including for any
          video you publish or distribute. Exporting a video does not grant you rights to the
          underlying music, and using a copyrighted track may require a licence from its rights
          holder.
        </p>
      </Section>

      <Section title="4. Local storage of your projects">
        <p>
          Project settings, custom shaders and custom scenes are saved in your browser's local
          storage (IndexedDB and localStorage) on your own device. This has consequences worth
          understanding:
        </p>
        <ul className="list-disc pl-5 space-y-1.5 marker:text-neutral-600">
          <li>Clearing your browser data will permanently delete your projects.</li>
          <li>Projects do not sync between browsers, devices or private windows.</li>
          <li>
            We hold no server-side copy, so we cannot recover anything you lose. Export work you
            want to keep.
          </li>
        </ul>
      </Section>

      <Section title="5. Custom code you write">
        <p>
          The Service lets you author custom GLSL shaders and custom Three.js scenes. This code
          runs in your own browser within a restricted sandbox that blocks network access, storage
          access and DOM access.
        </p>
        <p>
          That sandbox reduces risk but is not a guarantee. You are responsible for the code you
          write or paste in. Do not run custom code from sources you do not trust. Poorly written
          code can hang your browser tab or cause your GPU driver to reset.
        </p>
      </Section>

      <Section title="6. Acceptable use">
        <p>You agree not to use the Service to:</p>
        <ul className="list-disc pl-5 space-y-1.5 marker:text-neutral-600">
          <li>Infringe the intellectual property rights of others.</li>
          <li>Produce unlawful, harassing or deliberately harmful material.</li>
          <li>
            Attempt to break out of the custom-code sandbox, or use the Service to attack or
            disrupt any system.
          </li>
        </ul>
      </Section>

      <Section title="7. Availability">
        <p>
          The Service is provided on an as-available basis. We may change, suspend or discontinue
          any part of it at any time without notice. Features may be added, altered or removed.
        </p>
        <p>
          The Service depends on browser capabilities — including WebGL, the Web Audio API and
          WebCodecs — that vary between browsers, devices and drivers. We do not warrant that every
          feature, particularly video export, will work on every device.
        </p>
      </Section>

      <Section title="8. Disclaimer of warranties">
        <p>
          THE SERVICE IS PROVIDED "AS IS" AND "AS AVAILABLE", WITHOUT WARRANTIES OF ANY KIND,
          WHETHER EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE IMPLIED WARRANTIES OF
          MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NON-INFRINGEMENT.
        </p>
        <p>
          We do not warrant that the Service will be uninterrupted or error-free, or that any
          export will complete successfully or produce a file of any particular quality.
        </p>
      </Section>

      <Section title="9. Limitation of liability">
        <p>
          TO THE MAXIMUM EXTENT PERMITTED BY LAW, {SITE_NAME.toUpperCase()} SHALL NOT BE LIABLE FOR
          ANY INDIRECT, INCIDENTAL, SPECIAL, CONSEQUENTIAL OR EXEMPLARY DAMAGES, INCLUDING LOSS OF
          DATA, LOSS OF PROJECTS, LOST PROFITS OR LOSS OF GOODWILL, ARISING OUT OF OR RELATING TO
          YOUR USE OF THE SERVICE.
        </p>
        <p>
          This includes loss of locally stored projects, for which you are solely responsible, as
          described in section 4.
        </p>
      </Section>

      <Section title="10. Third-party components">
        <p>
          The Service is built with open-source libraries including Three.js and React, each
          governed by its own licence. Fonts are loaded from Google Fonts, whose servers receive a
          request when you load the page.
        </p>
      </Section>

      <Section title="11. Changes to these terms">
        <p>
          We may update these terms from time to time. The "last updated" date above will change
          when we do. Continuing to use the Service after an update means you accept the revised
          terms.
        </p>
      </Section>

      <Section title="12. Contact">
        <p>
          Questions about these terms? Reach us through the{' '}
          <Link to="/contact" className="text-sky-400 hover:text-sky-300 underline">
            contact form
          </Link>
          .
        </p>
      </Section>
    </SiteLayout>
  );
}
