// 🎛️ MOTOR DE ÁUDIO: ponto de entrada. O código fica em ./sounds/
// O resto do jogo continua importando deste arquivo.
export { getAudioContext, calcularPosicional } from './sounds/nucleo.js';
export { SONS } from './sounds/catalogo.js';
export { tocarSomChefe } from './sounds/efeitos-chefes.js';
export { tocarOncaComendo, tocarRosnadoArbusto, tocarSom, tocarMordidaPeixe, nomeMaterial, tocarMineracao, tocarMineracaoAutomatica, tocarCoelhoMastigando, tocarCoelhoCavando, tocarCoelhoSusto, tocarPassaroPegaAbelha, tocarMarteloReparo, tocarOncaFerida, tocarOncaMorte, tocarItemRaro, tocarInventarioCheio, tocarSobreviveuLuaDeSangue } from './sounds/tocar.js';
export { atualizarVolumesAudio } from './sounds/volumes.js';
export { tocarSomMolinete, tocarSomBolhas, atualizarSomPassos, tocarBatimento, tocarOfegar, tocarBarriga, tocarTiritar, tocarAlertaProximidade, tocarFarfalharFolhas, atualizarSomArco } from './sounds/jogador.js';
export { tocarSomPavio, tocarSomExplosao, tocarSomZumbi, tocarSomOnca, tocarSomFlechaAcerto } from './sounds/combate.js';
export { atualizarSomLava, atualizarSomFogueira, atualizarSomRio, atualizarSomTocha, atualizarSomAbelhas, atualizarSomArbustoQueimando, atualizarAmbienteCabana, atualizarAmbienteFrio } from './sounds/ambiente.js';
export { tocarSomLua, iniciarDroneAmbiente, pararDroneAmbiente, tocarCantoDeGrilo, tocarPioPassaro, tocarCoruja, tocarRajadaVento, tocarSapo, tocarMorcego, tocarUivoLobo, tocarGalhoQuebrando, tocarCigarra, tocarSabia, tocarCoroDaManha, tocarBateAsas, iniciarVentoMenu, garantirVentoMenu, pararVentoMenu } from './sounds/natureza.js';
export { atualizarAbafoChuva, iniciarSomChuva, pararSomChuva, tocarGoteiraCabana } from './sounds/chuva.js';
export { prepararTrovoes, tocarSomTrovao } from './sounds/trovao.js';
export { tocarStinger, tocarPercussao, tocarTambor, tocarInstrumento, tocarNotaMelodia } from './sounds/instrumentos.js';
