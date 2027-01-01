package com.ultimatefighter3d.network

import kotlinx.coroutines.*
import java.io.*
import java.net.*
import java.util.concurrent.atomic.AtomicLong

class LanGuestClient {
    private var socket: Socket? = null
    private var writer: BufferedWriter? = null
    private val scope = CoroutineScope(Dispatchers.IO + SupervisorJob())
    private val seq = AtomicLong(0L)
    private var lastServerSeq = 0L

    suspend fun discoverHostIp(roomCode: String, discoveryPort: Int = 45455): String? =
        withContext(Dispatchers.IO) {
            try {
                DatagramSocket().use { udp ->
                    udp.broadcast = true
                    udp.soTimeout = 2000
                    val probe = "UF3D_DISCOVER:$roomCode".toByteArray()
                    val broadcast = InetAddress.getByName("255.255.255.255")
                    udp.send(DatagramPacket(probe, probe.size, broadcast, discoveryPort))
                    val buf = ByteArray(256)
                    val resp = DatagramPacket(buf, buf.size)
                    udp.receive(resp)
                    val parts = String(resp.data, 0, resp.length).split(":")
                    if (parts.size >= 3 && parts[0] == "UF3D_HOST" && parts[1] == roomCode) {
                        return@withContext parts[2]
                    }
                }
            } catch (_: Exception) {}
            null
        }

    fun connect(
        hostIp: String,
        roomCode: String,
        gamePort: Int = 45454,
        onConnected: () -> Unit = {},
        onState: (String) -> Unit,
        onError: (String) -> Unit,
        onDisconnect: () -> Unit,
    ) {
        scope.launch {
            try {
                val sock = Socket()
                sock.tcpNoDelay = true
                sock.connect(InetSocketAddress(hostIp, gamePort), 4000)
                val reader = BufferedReader(InputStreamReader(sock.getInputStream()))
                val out = BufferedWriter(OutputStreamWriter(sock.getOutputStream()))

                out.write("JOIN:$roomCode\n")
                out.flush()
                val reply = reader.readLine()
                if (reply != "OK:HOST_READY") {
                    onError(reply ?: "Host rejected connection")
                    sock.close()
                    return@launch
                }

                socket = sock
                writer = out
                onConnected()
                while (isActive) {
                    val line = reader.readLine() ?: break
                    if (line.startsWith("STATE:")) {
                        val parts = line.split(":", limit = 3)
                        val incomingSeq = parts.getOrNull(1)?.toLongOrNull() ?: continue
                        if (incomingSeq <= lastServerSeq) continue
                        lastServerSeq = incomingSeq
                        onState(parts[2])
                    }
                }
                onDisconnect()
            } catch (e: Exception) {
                onError(e.message ?: "LAN connection failed")
            }
        }
    }

    fun sendInput(inputJson: String) {
        val id = seq.incrementAndGet()
        scope.launch {
            try {
                writer?.apply {
                    write("INPUT:$id:$inputJson\n")
                    flush()
                }
            } catch (_: IOException) {}
        }
    }

    fun sendName(playerName: String) {
        scope.launch {
            try {
                writer?.apply {
                    write("NAME:$playerName\n")
                    flush()
                }
            } catch (_: IOException) {}
        }
    }

    fun disconnect() {
        scope.cancel()
        socket?.close()
    }
}