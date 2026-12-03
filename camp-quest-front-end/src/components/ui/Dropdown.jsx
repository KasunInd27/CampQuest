import React from 'react';
import {
  Menu,
  MenuButton,
  MenuItems,
  MenuItem,
  MenuSeparator,
} from '@headlessui/react';
import { Link } from 'react-router-dom';
import { cn } from '../../lib/cn';

/**
 * Accessible keyboard-navigable dropdown menu powered by Headless UI.
 */
export function Dropdown({
  trigger,
  children,
  align = 'right',
  widthClass = 'w-56',
  className,
  menuClassName,
}) {
  return (
    <Menu as="div" className={cn('relative inline-block text-left', className)}>
      {({ open }) => (
        <>
          <MenuButton as={React.Fragment}>
            {typeof trigger === 'function' ? trigger({ open }) : trigger}
          </MenuButton>

          <MenuItems
            transition
            className={cn(
              'absolute mt-2 origin-top-right rounded-xl bg-surface-elevated border border-border-strong',
              'py-1.5 shadow-[var(--shadow-xl)] z-[var(--cq-z-dropdown)]',
              'focus:outline-none transition duration-150 ease-out motion-reduce:transition-none',
              'data-[closed]:opacity-0 data-[closed]:scale-95',
              align === 'left' ? 'left-0 origin-top-left' : 'right-0 origin-top-right',
              widthClass,
              menuClassName
            )}
          >
            {children}
          </MenuItems>
        </>
      )}
    </Menu>
  );
}

export function DropdownHeader({ className, children }) {
  return (
    <div className={cn('px-4 py-2.5 border-b border-border', className)}>
      {children}
    </div>
  );
}

export function DropdownDivider({ className }) {
  return <MenuSeparator className={cn('my-1.5 h-px bg-border', className)} />;
}

export function DropdownItem({
  to,
  href,
  onClick,
  icon,
  tone = 'default',
  disabled = false,
  className,
  children,
}) {
  const itemClasses = cn(
    'flex w-full items-center gap-2.5 px-4 py-2.5 text-sm font-medium transition-colors text-left cursor-pointer',
    'data-[disabled]:opacity-50 data-[disabled]:pointer-events-none',
    tone === 'danger'
      ? 'text-red-300 data-[focus]:bg-danger/15 data-[focus]:text-red-200'
      : 'text-text-secondary data-[focus]:bg-forest-600/80 data-[focus]:text-trail-lime',
    className
  );

  if (to) {
    return (
      <MenuItem disabled={disabled}>
        <Link to={to} onClick={onClick} className={itemClasses}>
          {icon && <span className="shrink-0 opacity-85" aria-hidden="true">{icon}</span>}
          <span className="truncate">{children}</span>
        </Link>
      </MenuItem>
    );
  }

  if (href) {
    return (
      <MenuItem disabled={disabled}>
        <a href={href} onClick={onClick} className={itemClasses}>
          {icon && <span className="shrink-0 opacity-85" aria-hidden="true">{icon}</span>}
          <span className="truncate">{children}</span>
        </a>
      </MenuItem>
    );
  }

  return (
    <MenuItem disabled={disabled}>
      <button type="button" onClick={onClick} className={itemClasses}>
        {icon && <span className="shrink-0 opacity-85" aria-hidden="true">{icon}</span>}
        <span className="truncate">{children}</span>
      </button>
    </MenuItem>
  );
}
