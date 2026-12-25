import { DynamicLayoutComponent } from '@abp/ng.core';
import { LoaderBarComponent } from '@abp/ng.theme.shared';
import { Component, DestroyRef, afterNextRender, inject } from '@angular/core';

@Component({
  selector: 'app-root',
  imports: [LoaderBarComponent, DynamicLayoutComponent],
  template: `
    <abp-loader-bar />
    <abp-dynamic-layout />
  `,
})
export class AppComponent {
  constructor() {
    const destroyRef = inject(DestroyRef);
    // LeptonX Lite renders its footer as a custom element without a landmark role (axe rule "region").
    // Give it the contentinfo role once it exists; the theme package itself is untouched.
    afterNextRender(() => {
      const mark = () => {
        const footer = document.querySelector('lpx-footer');
        if (footer && !footer.hasAttribute('role')) {
          footer.setAttribute('role', 'contentinfo');
        }
        return !!footer;
      };
      if (mark()) {
        return;
      }
      const observer = new MutationObserver(() => mark() && observer.disconnect());
      observer.observe(document.body, { childList: true, subtree: true });
      destroyRef.onDestroy(() => observer.disconnect());
    });
  }
}
