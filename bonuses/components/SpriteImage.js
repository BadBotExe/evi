export const SpriteImage = {
    props: {
        image: {
            type: String,
            default: null
        },
        fallbackSrc: {
            type: String,
            default: ''
        },
        alt: {
            type: String,
            default: ''
        },
        imgClass: {
            type: String,
            default: ''
        },
        placeholderClass: {
            type: String,
            default: 'src-img-ph'
        }
    },
    data() {
        return {
            failed: false
        };
    },
    watch: {
        image() {
            this.failed = false;
        },
        fallbackSrc() {
            this.failed = false;
        }
    },
    computed: {
        resolvedUrl() {
            return this.image || this.fallbackSrc;
        }
    },
    methods: {
        onError() {
            this.failed = true;
        }
    },
    template: `
        <img v-if="resolvedUrl && !failed" :src="resolvedUrl" :alt="alt" :class="imgClass" @error="onError">
        <div v-else :class="placeholderClass"></div>
    `
};
