// ---------------------------------------------------------------------------------------------------------------------
// Toast Utility
//
// Toasts are raised from managers and resource access, outside any component. `useToast()` reads its registry with
// `inject`, so it has to run inside the app's context: `init(app)` must be called before the first toast.
// ---------------------------------------------------------------------------------------------------------------------

import { type App, type VNode, h } from 'vue';
import { type BaseColorVariant, useToast } from 'bootstrap-vue-next';

// ---------------------------------------------------------------------------------------------------------------------

const DEFAULT_DURATION = 5000;

export interface ToastOptions
{
    /** How long the toast stays up, in milliseconds. */
    duration ?: number;
}

// ---------------------------------------------------------------------------------------------------------------------

class ToastUtil
{
    #app : App | null = null;

    init(app : App) : void
    {
        this.#app = app;
    }

    toast(message : string | VNode, variant : keyof BaseColorVariant, options : ToastOptions = {}) : void
    {
        if(!this.#app)
        {
            console.error('Toast raised before the toast utility was initialized:', message);
            return;
        }

        // There is no close button, so a toast without a duration would never leave.
        const { create } = this.#app.runWithContext(() => useToast());
        create({
            variant,
            noCloseButton: true,
            appendToast: true,
            modelValue: options.duration ?? DEFAULT_DURATION,
            slots: { default: () => message },
        });
    }

    // -----------------------------------------------------------------------------------------------------------------
    // Convenience Functions
    // -----------------------------------------------------------------------------------------------------------------

    info(message : string, options : ToastOptions = {}) : void
    {
        this.toast(message, 'info', options);
    }

    success(message : string, options : ToastOptions = {}) : void
    {
        this.toast(this.#buildLabeled('Success!', message), 'success', options);
    }

    warning(message : string, options : ToastOptions = {}) : void
    {
        this.toast(this.#buildLabeled('Warning!', message), 'warning', options);
    }

    error(message : string, options : ToastOptions = {}) : void
    {
        this.toast(this.#buildLabeled('Error!', message), 'danger', options);
    }

    #buildLabeled(label : string, message : string) : VNode
    {
        return h('div', {}, [ h('b', {}, [ ` ${ label } ` ]), ` ${ message }` ]);
    }
}

// ---------------------------------------------------------------------------------------------------------------------

export default new ToastUtil();

// ---------------------------------------------------------------------------------------------------------------------
