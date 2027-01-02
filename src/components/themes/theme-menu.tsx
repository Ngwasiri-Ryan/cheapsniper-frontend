'use client';

import { useTranslation } from 'react-i18next';
import { Icons } from '@/components/icons';
import { useThemeConfig } from '@/components/themes/active-theme';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu';
import { THEMES } from './theme.config';

/** The palette in the top bar: the colour themes of the dashboard. */
export function ThemeMenu() {
  const { t } = useTranslation();
  const { activeTheme, setActiveTheme } = useThemeConfig();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant='secondary'
            size='icon'
            aria-label={t('shell.theme')}
            title={t('shell.theme')}
          />
        }
      >
        <Icons.palette />
      </DropdownMenuTrigger>
      <DropdownMenuContent align='end' className='min-w-48'>
        <DropdownMenuGroup>
          <DropdownMenuLabel>{t('shell.theme')}</DropdownMenuLabel>
          <DropdownMenuRadioGroup value={activeTheme} onValueChange={setActiveTheme}>
            {THEMES.map((theme) => (
              <DropdownMenuRadioItem key={theme.value} value={theme.value}>
                {theme.name}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
