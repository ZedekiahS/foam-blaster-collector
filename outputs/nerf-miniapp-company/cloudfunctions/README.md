# 独立论坛与玩家评分云函数

1. 在微信开发者工具中开通云开发环境。
2. 新建集合 `reviews`、`ownerships`、`review_reports`、`community_users`、`community_posts`、`community_replies` 和 `community_reports`，数据库权限均设为“所有用户不可读写”；客户端只通过云函数访问。
3. 上传并部署 `publicReviews` 与 `community` 两个云函数，同时在云端安装依赖。
4. 云函数以 OpenID 和型号生成确定性文档 ID，实现“每个用户、每个型号一条当前评分”，不会把 OpenID 或内部身份键返回客户端。
5. 评分与基础型号拥有记录在同一数据库事务内写入；评论通过微信内容安全接口后才公开显示。
6. `community` 提供独立论坛主题、回复和举报。交流主题可以选择关联型号，求购主题必须关联型号；论坛不会读取或改写型号评分。
7. 在 `community` 云函数配置环境变量 `COMMUNITY_ADMIN_OPENIDS`，值为允许进入内容管理页的 OpenID，多个值用英文逗号分隔。不要把管理员 OpenID 写进客户端代码。
8. 玩家头像上传到云存储的 `community-avatars/` 目录。正式上线前在云存储权限中禁止客户端任意覆盖和删除他人文件，并确定旧头像的定期清理策略。
9. `review_reports` 与 `community_reports` 必须接入管理端处理、申诉和账号处置流程；仅保存举报记录不等于完成内容治理。
