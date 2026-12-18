<!----------------------------------------------------------------------------------------------------------------------
  -- Account Field
  --------------------------------------------------------------------------------------------------------------------->

<template>
    <div class="mb-3">
        <label :for="id" class="form-label">{{ label }}</label>
        <input
            :id="id"
            ref="input"
            v-model="value"
            class="form-control"
            :class="{ 'is-invalid': shownProblem, 'is-valid': isShownValid }"
            :type="type"
            :autocomplete="autocomplete"
            :aria-describedby="`${ id }-feedback ${ id }-description`"
            :aria-invalid="shownProblem !== undefined"
            required
            @blur="isTouched ||= value !== ''"
            @invalid.prevent="onInvalid()"
        >
        <div :id="`${ id }-feedback`" aria-live="polite">
            <div v-if="shownProblem" class="invalid-feedback d-block">
                {{ shownProblem }}
            </div>
        </div>
        <div v-if="description" :id="`${ id }-description`" class="form-text">
            {{ description }}
        </div>
    </div>
</template>

<!--------------------------------------------------------------------------------------------------------------------->

<script lang="ts" setup>
    import { computed, onMounted, ref, useTemplateRef, watch } from 'vue';

    //------------------------------------------------------------------------------------------------------------------

    interface Props
    {
        id : string;
        label : string;
        autocomplete : string;
        type ?: 'text' | 'email' | 'password';
        description ?: string;

        /** Shown when the field is left empty. */
        blankMessage : string;

        /** What's wrong with the value, if anything. Not asked about an empty one. */
        findProblem ?: (value : string) => string | undefined;

        /** Reports a problem while the value is still being typed, instead of once the field is left. */
        isEager ?: boolean;

        /** Marks the field when there's nothing wrong with it. */
        showsValid ?: boolean;

        /** What the server said about the value. Shown until the value changes. */
        serverError ?: string;
    }

    const {
        type = 'text',
        description = undefined,
        findProblem = undefined,
        serverError = undefined,
        ...props
    } = defineProps<Props>();

    const value = defineModel<string>({ required: true });

    //------------------------------------------------------------------------------------------------------------------
    // Refs
    //------------------------------------------------------------------------------------------------------------------

    const input = useTemplateRef<HTMLInputElement>('input');
    const isTouched = ref(false);
    const currentServerError = ref<string>();

    // The browser has rules of its own for some types, which can refuse a value we have no complaint about.
    const browserProblem = ref<string>();

    //------------------------------------------------------------------------------------------------------------------
    // Computed
    //------------------------------------------------------------------------------------------------------------------

    const problem = computed(() =>
    {
        // Spaces count in a password, and nowhere else.
        const isBlank = (type === 'password' ? value.value : value.value.trim()) === '';
        return isBlank ? props.blankMessage : findProblem?.(value.value);
    });

    const shownProblem = computed(() =>
    {
        if(currentServerError.value) { return currentServerError.value; }

        const isEagerlyShown = props.isEager && value.value !== '';
        return isTouched.value || isEagerlyShown ? problem.value ?? browserProblem.value : undefined;
    });

    const isShownValid = computed(() => props.showsValid && !problem.value && !shownProblem.value);

    //------------------------------------------------------------------------------------------------------------------
    // Methods
    //------------------------------------------------------------------------------------------------------------------

    // The browser refuses to submit a form while one of its inputs has a custom validity message.
    function updateValidity() : void
    {
        input.value?.setCustomValidity(problem.value ?? '');
    }

    // Runs for each bad field when the form is submitted. Cancelling the event hides the browser's own message, but
    // also stops it from moving to the first bad field.
    function onInvalid() : void
    {
        isTouched.value = true;
        browserProblem.value = input.value?.validationMessage;

        if(input.value && input.value.form?.querySelector('input:invalid') === input.value) { input.value.focus(); }
    }

    //------------------------------------------------------------------------------------------------------------------
    // Watchers
    //------------------------------------------------------------------------------------------------------------------

    watch(problem, updateValidity);

    watch(value, () =>
    {
        currentServerError.value = undefined;
        browserProblem.value = undefined;
    });

    watch(() => serverError, (error) => { currentServerError.value = error; });

    //------------------------------------------------------------------------------------------------------------------
    // Lifecycle Hooks
    //------------------------------------------------------------------------------------------------------------------

    onMounted(updateValidity);
</script>

<!--------------------------------------------------------------------------------------------------------------------->
