export const MobileSectionPicker = {
    props: { modelValue: Boolean, label: String, placeholder: Boolean },
    emits: ['update:modelValue'],
    watch: {
        modelValue(open) {
            if (open) this.$nextTick(() => {
                this.$el.querySelector('[aria-current="true"]')?.scrollIntoView({ block: 'nearest' });
            });
        }
    },
    template: `
        <div class="mobile-bonus-wrap" @keydown.esc="$emit('update:modelValue', false)">
            <button type="button" class="bonus-select-box" :class="{ open: modelValue }"
                    :aria-expanded="modelValue" @click="$emit('update:modelValue', !modelValue)">
                <span class="bonus-select-label" :class="{ placeholder }">{{ label }}</span>
                <span class="bonus-select-chevron" aria-hidden="true">&#9660;</span>
            </button>
            <div v-if="modelValue" class="bonus-dropdown mobile-dropdown open" @click.stop>
                <slot></slot>
            </div>
        </div>
    `
};
