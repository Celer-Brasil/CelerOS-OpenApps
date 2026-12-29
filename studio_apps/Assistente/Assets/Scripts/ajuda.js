exports.start = function (ctx) {
    var info = System.getInfo();
    ctx.st.ajuda = "Toque em Texto ou segure Falar para gravar. Confira a chave de IA nos Ajustes. Use Voltar para retornar à conversa." +
        (info.navigationBarHeight ? (info.appHeight === info.screenH ?
            " Deslize da borda inferior para mostrar a barra." :
            " Início e Recentes ficam na barra inferior.") : "");
};

// Tela Ajuda: so volta para a conversa.
exports.event = function (name, value, ctx) {
    if (name === 'voltar') ctx.back();
};
