import { Injectable } from '@angular/core';

import { DEMO_CONFIG } from '@config/demo.config';

import { STORAGE_KEYS } from '@config/storage.config';

@Injectable({
  providedIn: 'root',
})
export class DemoService {
  resetData(): void {
    if (!DEMO_CONFIG.enabled) {
      throw new Error(
        'El restablecimiento solamente está disponible ' + 'en el entorno de demostración.',
      );
    }

    const keys = Object.values(STORAGE_KEYS);

    const backup = keys.map((key) => ({
      key,
      value: localStorage.getItem(key),
    }));

    try {
      for (const key of keys) {
        localStorage.removeItem(key);
      }
    } catch {
      try {
        for (const item of backup) {
          if (item.value === null) {
            localStorage.removeItem(item.key);
          } else {
            localStorage.setItem(item.key, item.value);
          }
        }
      } catch {
        throw new Error(
          'No se pudo completar el restablecimiento ' + 'ni recuperar todos los datos anteriores.',
        );
      }

      throw new Error('No se pudieron restablecer los datos de demostración.');
    }

    window.location.reload();
  }
}
