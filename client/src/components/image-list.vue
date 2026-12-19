<script setup lang="ts">
import { UnwrapNestedRefs } from 'vue'
const imageStore = useImageStore()
const { t } = useLanguage()
const emit = defineEmits(['click-image'])

interface Props {
	showInfoText?: boolean // 是否显示提示信息
	autoLoad?: boolean | number // 是否自动加载(数字表示自动加载几次，true表示始终自动加载)
}
const props = withDefaults(defineProps<Props>(), {
	showInfoText: true,
	autoLoad: true,
})

const state = reactive({
	loadMap: {}, // 图片加载状态
	loadCount: 2, // 加载次数 3-loadCount 为实际加载次数
	listVersion: 0, // 列表被整体替换的次数(参与 key，强制重建加载链)
}) as UnwrapNestedRefs<any>

const imageList = ref()

watch(
	() => imageStore.filterVersion,
	() => {
		state.loadMap = {}
		state.loadCount = 2
	}
)

// 搜索/清空后的刷新会整体替换列表：被复用的列表项不会重新登记加载链，
// 后面的图会一直卡在占位图，所以在新数据到达的同一次渲染里重置加载链并让列表项全部重新挂载
// (等 refreshing 变回 false 再做会多渲染一次，刚挂载的 pmage 被立即卸载后会报错)
let pendingListReset = false
watch(
	() => imageStore.refreshing,
	(refreshing) => {
		if (refreshing) pendingListReset = true
	}
)
watch(
	() => imageStore.dataList,
	() => {
		if (!pendingListReset) return
		pendingListReset = false
		state.loadMap = {}
		state.listVersion++
	}
)

// 随机模式切换时重置图片加载状态
watch(
	() => imageStore.randomVersion,
	() => {
		state.loadMap = {}
		state.loadCount = 2
	}
)

// 节流
// const reduceFn = (fn: Function, delay = 100) => {
// 	let allowFlag = true
// 	return () => {
// 		if (allowFlag) {
// 			allowFlag = false
// 			fn.apply(this)
// 			setTimeout(() => {
// 				allowFlag = true
// 			}, delay)
// 		}
// 	}
// }

// 防抖
const debounce = (fn: Function, delay = 100) => {
	let timer: any = null
	return () => {
		if (timer) {
			clearTimeout(timer)
		}
		timer = setTimeout(() => {
			fn.apply(this)
		}, delay)
	}
}

// 检查滚动状态，决定是否加载
const checkScrollForAutoLoad = () => {
	if (imageStore.noMore) return
	const safety = 100 // 提前加载距离
	const clientHeight =
		document.body.clientHeight || document.documentElement.clientHeight
	const rect = imageList.value.getBoundingClientRect()
	if (
		props.autoLoad === true ||
		(typeof props.autoLoad === 'number' && state.loadCount < props.autoLoad)
	) {
		// 说明可以自动加载
		if (rect.bottom - safety < clientHeight && !imageStore.loadingMore) {
			// 说明划到了需要加载的位置并且当前没有正在加载
			debounce(imageStore.loadMore)()
			state.loadCount++
		}
	}
}

const debounceCheckScrollForAutoLoad = debounce(checkScrollForAutoLoad)

// 第一次进入页面时检查一次是否需要加载
// debounceCheckScrollForAutoLoad()

const listenScroll = () => {
	window.addEventListener('scroll', debounceCheckScrollForAutoLoad, true)
}

onActivated(() => {
	if (props.autoLoad) listenScroll()
})

onDeactivated(() => {
	window.removeEventListener('scroll', debounceCheckScrollForAutoLoad, true)
})

const beforeLoad = (next: Function, index: number) => {
	state.loadMap[index] = {
		status: false,
		next,
	}
	if (index === 0) next()
	if (state.loadMap[index - 1] && state.loadMap[index - 1].status === true) {
		next()
	}
}

const onload = (index: number) => {
	// 搜索/随机切换会清空 loadMap，旧图片迟到的回调直接忽略
	if (!state.loadMap[index]) return
	state.loadMap[index].status = true
	nextTick(() => {
		state.loadMap[index + 1] && state.loadMap[index + 1].next()
	})
}

const onerror = (index: number) => {
	if (!state.loadMap[index]) return
	state.loadMap[index].status = false
	nextTick(() => {
		state.loadMap[index + 1] && state.loadMap[index + 1].next()
	})
}

const clickImage = (item: any) => {
	emit('click-image', item)
}
</script>

<template>
	<div ref="imageList" class="image-list">
		<div
			v-if="
				props.showInfoText && imageStore.refreshing && !imageStore.isRandomMode
			"
			class="info-text is-refreshing"
		>
			{{ t('notice.refreshing') }}
		</div>
		<div
			v-if="props.showInfoText && imageStore.randomLoading"
			class="info-text is-refreshing"
		>
			{{ t('notice.refreshing') }}
		</div>
		<div
			v-for="(item, index) in imageStore.isRandomMode
				? imageStore.randomList
				: imageStore.dataList"
			:key="`${state.listVersion}-${imageStore.randomVersion}-${item?.id}`"
			class="image-item"
			@click="clickImage(item)"
		>
			<pmage
				:placeholder="item?.base64"
				:src="item?.url.thumbnail"
				class="image"
				@before-load="(next: Function) => beforeLoad(next, index)"
				@onload="onload(index)"
				@onerror="onerror(index)"
			/>
			<slot name="content" :data="item"></slot>
		</div>
		<div
			v-if="
				props.showInfoText && imageStore.loadingMore && !imageStore.isRandomMode
			"
			class="info-text is-loading-more"
		>
			{{ t('notice.loadingMore') }}
		</div>
		<div
			v-if="props.showInfoText && imageStore.noMore && !imageStore.isRandomMode"
			class="info-text is-no-more"
		>
			{{ t('notice.noMore') }}
		</div>
		<div
			v-if="
				props.showInfoText &&
				imageStore.isRandomMode &&
				!imageStore.randomLoading &&
				imageStore.randomList.length > 0
			"
			class="info-text is-random-home"
			@click="imageStore.exitRandomMode()"
		>
			{{ t('notice.randomHome') }}
		</div>
	</div>
</template>
