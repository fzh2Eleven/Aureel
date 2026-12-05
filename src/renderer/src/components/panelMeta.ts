import type { PanelTab } from "../lib/canvas";
import type { IconName } from "./Icons";

export const PANEL_META: Record<
  PanelTab,
  { label: string; icon: IconName; title: string; subtitle: string }
> = {
  features: {
    label: "特征池",
    icon: "sparkles",
    title: "特征池",
    subtitle: "角色、场景、产品与风格锁定；每次生成自动注入提示词包。",
  },
  threeView: {
    label: "三视图",
    icon: "user",
    title: "角色三视图",
    subtitle: "直出正 / 侧 / 背同框定妆图，确认后再加入特征池或资产库。",
  },
  sceneView: {
    label: "场景图",
    icon: "mountain",
    title: "场景定妆图",
    subtitle: "生成统一空间、光线与材质参考，降低跨镜头场景漂移。",
  },
  models: {
    label: "模型",
    icon: "cpu",
    title: "模型路由",
    subtitle: "按节点混搭外部模型；API Key 加密保存，图像/综合模型可直接出图。",
  },
  tasks: {
    label: "任务",
    icon: "listChecks",
    title: "任务队列",
    subtitle: "提示词包、执行状态与产出回填。",
  },
  versions: {
    label: "版本",
    icon: "history",
    title: "版本树",
    subtitle: "画布快照、回退与分支。",
  },
  assets: {
    label: "资产",
    icon: "images",
    title: "资产库",
    subtitle: "上传文件、登记链接与任务产出统一归档。",
  },
  settings: {
    label: "设置",
    icon: "settings",
    title: "桌面设置",
    subtitle: "AI 接口、本地数据目录与运行信息。密钥使用系统安全存储。",
  },
};
